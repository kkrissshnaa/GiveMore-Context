// app/api/flux_edit+api.ts
import fluxEditTemplate from './flux_edit.json';
import { Buffer } from 'buffer';
import {
  BLANK_1X1_PNG,
  buildSpatialPrompt,
  errorResponse,
  getComfyUrls,
  hasValidPromptOrRegions,
  HttpError,
  parseJsonBody,
  resolveComfyAspectRatio,
  runComfyWorkflow,
} from '../../lib/comfyui';

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};

async function uploadImageToComfy(
  imageSrc: string,
  comfyUrl: string,
  signal?: AbortSignal
): Promise<string> {
  if (!imageSrc) return '';

  // Allow referencing an already-uploaded ComfyUI filename (without path traversal)
  if (
    !imageSrc.startsWith('http') &&
    !imageSrc.startsWith('data:') &&
    !imageSrc.startsWith('file:') &&
    !imageSrc.startsWith('blob:') &&
    !imageSrc.includes('/') &&
    !imageSrc.includes('\\') &&
    !imageSrc.includes('..')
  ) {
    return imageSrc;
  }

  let buffer: Buffer | null = null;
  let mimeType = 'image/png';

  if (imageSrc.startsWith('data:')) {
    const match = /^data:([^;,]+)?(?:;base64)?,(.*)$/s.exec(imageSrc);
    if (!match) {
      throw new HttpError('Invalid data URL format for reference image', 400);
    }
    if (match[1] && MIME_TO_EXT[match[1].toLowerCase()]) {
      mimeType = match[1].toLowerCase();
    }
    buffer = Buffer.from(match[2], 'base64');
  } else if (imageSrc.startsWith('http://') || imageSrc.startsWith('https://')) {
    const res = await fetch(imageSrc, { signal });
    if (!res.ok) {
      throw new HttpError(`Failed to fetch reference image (${res.status})`, 400);
    }
    const contentType = res.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
    if (contentType && MIME_TO_EXT[contentType]) {
      mimeType = contentType;
    }
    const arrayBuffer = await res.arrayBuffer();
    buffer = Buffer.from(arrayBuffer);
  } else {
    throw new HttpError(
      'Unsupported reference image URI. Please upload an image or provide an HTTP/data URL.',
      400
    );
  }

  if (!buffer || buffer.length === 0) {
    return '';
  }

  const ext = MIME_TO_EXT[mimeType] || 'png';
  const filename = `ref_${Date.now()}_${Math.floor(Math.random() * 1000)}.${ext}`;
  const file = new File([new Uint8Array(buffer)], filename, { type: mimeType });
  const formData = new FormData();
  formData.append('image', file);
  formData.append('overwrite', 'true');

  let uploadRes: Response;
  try {
    uploadRes = await fetch(`${comfyUrl}/upload/image`, {
      method: 'POST',
      body: formData,
      signal,
    });
  } catch (err) {
    const code = (err as any)?.cause?.code || (err as any)?.code;
    if (code === 'ECONNREFUSED' || String(err).toLowerCase().includes('fetch failed')) {
      throw new HttpError(
        `Cannot connect to ComfyUI at ${comfyUrl}. Make sure ComfyUI is running locally or configure COMFYUI_URL.`,
        503
      );
    }
    throw new HttpError('Failed to upload reference image to ComfyUI', 502);
  }

  if (!uploadRes.ok) {
    const text = await uploadRes.text();
    throw new HttpError(`ComfyUI image upload failed: ${text || uploadRes.statusText}`, 502);
  }

  const uploadData = await uploadRes.json();
  return uploadData?.name || filename;
}

export async function POST(request: Request, parsedBody?: Record<string, any>) {
  try {
    const body = parsedBody ?? (await parseJsonBody(request));
    const userPrompt = typeof body.prompt === 'string' ? body.prompt : '';
    const userAspectRatio = body.aspectRatio;
    const userQuality = body.quality;
    const canvasRegions = Array.isArray(body.canvasRegions) ? body.canvasRegions : [];

    if (!hasValidPromptOrRegions(userPrompt, canvasRegions)) {
      throw new HttpError('Prompt or Reference Canvas regions are required', 400);
    }

    let refs: string[] = [];
    if (Array.isArray(body.referenceImages) && body.referenceImages.length > 0) {
      refs = body.referenceImages.filter((item: unknown) => typeof item === 'string' && item.length > 0).slice(0, 2);
    } else if (typeof body.referenceImage === 'string' && body.referenceImage.length > 0) {
      refs = [body.referenceImage];
    }

    const workflow = JSON.parse(JSON.stringify(fluxEditTemplate));

    // 1. Inject prompt (with optional Reference Canvas spatial layout) into Node "92:109"
    if (workflow['92:109']) {
      workflow['92:109'].inputs.text = buildSpatialPrompt(userPrompt, canvasRegions);
    }

    // 2. Aspect Ratio & Quality on Node "92:158"
    if (workflow['92:158']) {
      workflow['92:158'].inputs.aspect_ratio = resolveComfyAspectRatio(userAspectRatio);

      if (userQuality === 'Fast') workflow['92:158'].inputs.megapixels = 0.75;
      else if (userQuality === 'Max' || userQuality === 'Quality') workflow['92:158'].inputs.megapixels = 1.5;
      else workflow['92:158'].inputs.megapixels = 1;
    }

    // Sync Flux2Scheduler (Node "92:102") width and height with ResolutionSelector (Node "92:158")
    if (workflow['92:102']) {
      workflow['92:102'].inputs.width = ['92:158', 0];
      workflow['92:102'].inputs.height = ['92:158', 1];
    }

    // 3. Seed on Node "92:106"
    if (workflow['92:106']) {
      workflow['92:106'].inputs.noise_seed = Math.floor(Math.random() * 1000000000000);
    }

    // 4. Pass Reference Images into Node "76" and Node "157" (safely fallback to valid 1x1 PNG if missing)
    const { internalUrl } = getComfyUrls();
    let img1Name = '';
    let img2Name = '';
    if (refs.length === 2) {
      [img1Name, img2Name] = await Promise.all([
        uploadImageToComfy(refs[0], internalUrl, request.signal),
        uploadImageToComfy(refs[1], internalUrl, request.signal),
      ]);
    } else if (refs.length === 1) {
      img1Name = await uploadImageToComfy(refs[0], internalUrl, request.signal);
      img2Name = img1Name;
    }

    if (!img1Name && !img2Name) {
      const blankName = await uploadImageToComfy(BLANK_1X1_PNG, internalUrl, request.signal);
      img1Name = blankName;
      img2Name = blankName;
    } else {
      if (!img1Name) img1Name = await uploadImageToComfy(BLANK_1X1_PNG, internalUrl, request.signal);
      if (!img2Name) img2Name = img1Name;
    }

    if (workflow['76']) workflow['76'].inputs.image = img1Name;
    if (workflow['157']) workflow['157'].inputs.image = img2Name;

    const imageUrl = await runComfyWorkflow({
      workflow,
      clientId: 'expo-api-fluxedit',
      preferredNodeId: '122',
      signal: request.signal,
    });

    return Response.json({ success: true, imageUrl });
  } catch (error) {
    console.error('Flux Edit API Route failed:', error);
    return errorResponse(error, 'Failed to generate image');
  }
}
