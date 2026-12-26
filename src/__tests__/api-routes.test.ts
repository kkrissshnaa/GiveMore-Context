import { Buffer } from 'buffer';
import {
  BLANK_1X1_PNG,
  buildComfyImageUrl,
  buildSpatialPrompt,
  formatComfyQueueError,
  hasValidPromptOrRegions,
  resolveCanonicalModel,
  resolveComfyAspectRatio,
} from '../lib/comfyui';
import { POST as generationPost } from '../app/api/generation+api';
import { POST as krea2Post } from '../app/api/krea2+api';
import { POST as ideogram4Post } from '../app/api/ideogram4+api';
import { POST as fluxEditPost } from '../app/api/flux_edit+api';
import { GET as healthGet } from '../app/api/health+api';

describe('comfyui shared utilities', () => {
  test('BLANK_1X1_PNG decodes to a valid PNG image header', () => {
    const base64 = BLANK_1X1_PNG.replace(/^data:image\/png;base64,/, '');
    const buf = Buffer.from(base64, 'base64');
    expect(buf.length).toBeGreaterThan(20);
    // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
    expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  });

  test('resolveCanonicalModel maps aliases and Explore model names', () => {
    expect(resolveCanonicalModel('krea2')).toBe('krea2');
    expect(resolveCanonicalModel('Krea AI v2')).toBe('krea2');
    expect(resolveCanonicalModel('flux-edit')).toBe('flux-edit');
    expect(resolveCanonicalModel('flux_edit')).toBe('flux-edit');
    expect(resolveCanonicalModel('Flux 1.1 Pro')).toBe('flux-edit');
    expect(resolveCanonicalModel('ideogram4')).toBe('ideogram4');
    expect(resolveCanonicalModel('Ideogram v2')).toBe('ideogram4');
    expect(resolveCanonicalModel(undefined)).toBe('krea2');
  });

  test('resolveComfyAspectRatio maps supported presets and falls back safely', () => {
    expect(resolveComfyAspectRatio('1:1')).toBe('1:1 (Square)');
    expect(resolveComfyAspectRatio('4:5')).toBe('4:5 (Portrait)');
    expect(resolveComfyAspectRatio('16:9')).toBe('16:9 (Widescreen)');
    expect(resolveComfyAspectRatio('9:16')).toBe('9:16 (Portrait Widescreen)');
    expect(resolveComfyAspectRatio('invalid')).toBe('1:1 (Square)');
  });

  test('buildSpatialPrompt formats canvas regions into spatial instructions', () => {
    const out = buildSpatialPrompt('Studio photo', [
      { x: 10, y: 15, width: 30, height: 40, prompt: 'amber glass bottle' },
      { x: 70, y: 70, width: 25, height: 25, prompt: '   ' },
    ]);
    expect(out).toContain('Studio photo');
    expect(out).toContain('Spatial composition & layout:');
    expect(out).toContain('[Location: top-left (x: 10%, y: 15%, width: 30%, height: 40%)]: amber glass bottle');
    expect(out).not.toContain('70%');
  });

  test('hasValidPromptOrRegions rejects blank prompts without valid regions', () => {
    expect(hasValidPromptOrRegions('', [])).toBe(false);
    expect(hasValidPromptOrRegions('   ', [{ prompt: '  ' }])).toBe(false);
    expect(hasValidPromptOrRegions('cyberpunk neon', [])).toBe(true);
    expect(hasValidPromptOrRegions('', [{ prompt: 'watch on marble' }])).toBe(true);
  });

  test('formatComfyQueueError extracts node errors cleanly', () => {
    const msg = formatComfyQueueError(
      'Bad Request',
      JSON.stringify({
        error: { message: 'Prompt outputs failed validation' },
        node_errors: {
          '76': {
            class_type: 'LoadImage',
            errors: [{ details: 'Invalid image file' }],
          },
        },
      })
    );
    expect(msg).toContain('Prompt outputs failed validation');
    expect(msg).toContain('Node 76 (LoadImage): Invalid image file');
  });

  test('buildComfyImageUrl safely encodes filename and subfolder params', () => {
    const url = buildComfyImageUrl('http://127.0.0.1:8188', {
      filename: 'output 01.png',
      subfolder: 'batch/sub',
      type: 'output',
    });
    expect(url).toBe('http://127.0.0.1:8188/view?filename=output+01.png&subfolder=batch%2Fsub&type=output');
  });
});

describe('API route validation & ComfyUI flow', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test('returns 400 for malformed JSON across generation routes', async () => {
    const badReq = new Request('http://localhost/api/generation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad-json',
    });
    const res = await generationPost(badReq);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.success).toBe(false);
  });

  test('returns 400 when prompt and canvasRegions are both empty', async () => {
    for (const handler of [krea2Post, ideogram4Post, fluxEditPost]) {
      const req = new Request('http://localhost/api/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: '   ', canvasRegions: [] }),
      });
      const res = await handler(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.success).toBe(false);
    }
  });

  test('generation dispatcher executes krea2 workflow and extracts output image URL', async () => {
    const calls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url.endsWith('/prompt')) {
        return new Response(JSON.stringify({ prompt_id: 'pid-123' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/history/pid-123')) {
        return new Response(
          JSON.stringify({
            'pid-123': {
              status: { status_str: 'success' },
              outputs: {
                '15': {
                  images: [{ filename: 'krea_001.png', subfolder: '', type: 'output' }],
                },
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not found', { status: 404 });
    }) as typeof fetch;

    const req = new Request('http://localhost/api/generation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'krea2',
        prompt: 'Studio product shot',
        aspectRatio: '16:9',
        quality: 'Balanced',
      }),
    });

    const res = await generationPost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.imageUrl).toContain('filename=krea_001.png');
    expect(calls.some((u) => u.endsWith('/prompt'))).toBe(true);
    expect(calls.some((u) => u.includes('/history/pid-123'))).toBe(true);
  });

  test('health endpoint reports comfyui connectivity cleanly', async () => {
    globalThis.fetch = (async () => {
      throw new Error('ECONNREFUSED');
    }) as typeof fetch;

    const res = await healthGet();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.comfyui.connected).toBe(false);
    expect(data.models).toEqual(['krea2', 'flux-edit', 'ideogram4']);
  });
});
