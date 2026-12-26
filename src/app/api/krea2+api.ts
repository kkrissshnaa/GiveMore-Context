// app/api/krea2+api.ts
import workflowTemplate from './workflow_api.json';
import {
  buildSpatialPrompt,
  errorResponse,
  hasValidPromptOrRegions,
  HttpError,
  parseJsonBody,
  resolveComfyAspectRatio,
  runComfyWorkflow,
} from '../../lib/comfyui';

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

    const workflow = JSON.parse(JSON.stringify(workflowTemplate));

    // 1. Inject prompt & Canvas regions
    const finalPrompt = buildSpatialPrompt(userPrompt, canvasRegions);
    if (workflow['6']) {
      workflow['6'].inputs.text = finalPrompt;
    }

    // 2. Aspect Ratio & Quality
    if (workflow['8']) {
      workflow['8'].inputs.aspect_ratio = resolveComfyAspectRatio(userAspectRatio);

      if (userQuality === 'Fast') workflow['8'].inputs.megapixels = 0.75;
      else if (userQuality === 'Max' || userQuality === 'Quality') workflow['8'].inputs.megapixels = 1.5;
      else workflow['8'].inputs.megapixels = 1;
    }

    // 3. Seed
    if (workflow['10']) {
      workflow['10'].inputs.seed = Math.floor(Math.random() * 1000000000000);
    }

    const imageUrl = await runComfyWorkflow({
      workflow,
      clientId: 'expo-api-krea2',
      preferredNodeId: '15',
      signal: request.signal,
    });

    return Response.json({ success: true, imageUrl });
  } catch (error) {
    console.error('Krea2 API Route failed:', error);
    return errorResponse(error, 'Failed to generate image');
  }
}
