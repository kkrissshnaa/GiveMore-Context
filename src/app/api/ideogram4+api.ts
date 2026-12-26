// app/api/ideogram4+api.ts
import ideogram4Template from './ideogram4.json';
import {
  errorResponse,
  hasValidPromptOrRegions,
  HttpError,
  normalizeAspectRatio,
  parseJsonBody,
  runComfyWorkflow,
} from '../../lib/comfyui';

export { normalizeAspectRatio };

export async function POST(request: Request, parsedBody?: Record<string, any>) {
  try {
    const body = parsedBody ?? (await parseJsonBody(request));
    const userPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const userAspectRatio = body.aspectRatio;
    const userQuality = body.quality;
    const canvasRegions = Array.isArray(body.canvasRegions) ? body.canvasRegions : [];

    if (!hasValidPromptOrRegions(userPrompt, canvasRegions)) {
      throw new HttpError('Prompt or Reference Canvas regions are required', 400);
    }

    const workflow = JSON.parse(JSON.stringify(ideogram4Template));

    // 1. Inject prompt and dynamic elements_data into Node "185" (Ideogram4PromptBuilderKJ)
    if (workflow['185']) {
      workflow['185'].inputs.high_level_description = userPrompt;

      const validRegions = canvasRegions.filter(
        (region: any) => typeof region?.prompt === 'string' && region.prompt.trim().length > 0
      );

      if (validRegions.length > 0) {
        const elements = validRegions.map((region: any) => ({
          x: Math.max(0, Math.min(1, (Number(region.x) || 0) / 100)),
          y: Math.max(0, Math.min(1, (Number(region.y) || 0) / 100)),
          w: Math.max(0.01, Math.min(1, (Number(region.width) || 20) / 100)),
          h: Math.max(0.01, Math.min(1, (Number(region.height) || 20) / 100)),
          type: 'obj',
          text: '',
          desc: region.prompt.trim(),
          palette: [],
        }));
        workflow['185'].inputs.elements_data = JSON.stringify(elements);
      } else {
        workflow['185'].inputs.elements_data = '[]';
      }
    }

    // 2. Aspect Ratio & Quality on Node "191"
    if (workflow['191']) {
      const ratio = normalizeAspectRatio(userAspectRatio);
      workflow['191'].inputs.custom_ratio = true;
      workflow['191'].inputs.custom_aspect_ratio = ratio;

      if (userQuality === 'Fast') workflow['191'].inputs.megapixel = '0.5';
      else if (userQuality === 'Max' || userQuality === 'Quality') workflow['191'].inputs.megapixel = '1.5';
      else workflow['191'].inputs.megapixel = '1.0';
    }

    // 3. Seed on Node "197"
    if (workflow['197']) {
      workflow['197'].inputs.seed = Math.floor(Math.random() * 1000000000000);
    }

    // 4. Remove preview/graph nodes so ComfyUI doesn't render or return them
    delete workflow['189'];
    delete workflow['199'];

    const imageUrl = await runComfyWorkflow({
      workflow,
      clientId: 'expo-api-ideogram4',
      preferredNodeId: '200',
      ignoreNodeIds: ['189', '199'],
      signal: request.signal,
    });

    return Response.json({ success: true, imageUrl });
  } catch (error) {
    console.error('Ideogram4 API Route failed:', error);
    return errorResponse(error, 'Failed to generate image');
  }
}
