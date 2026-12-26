// Shared server-side helpers for ComfyUI workflow execution and validation

export const DEFAULT_COMFYUI_URL = 'http://127.0.0.1:8188';

// Valid 1x1 transparent PNG (68 bytes) used as fallback when Flux Edit has < 2 reference images
export const BLANK_1X1_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

export interface CanvasRegionInput {
  id?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  prompt?: string;
}

export interface ComfyOutputImage {
  filename: string;
  subfolder?: string;
  type?: string;
}

export class HttpError extends Error {
  status: number;
  constructor(message: string, status: number = 500) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export function getComfyUrls(): { internalUrl: string; publicUrl: string } {
  const internalUrl = (process.env.COMFYUI_URL || DEFAULT_COMFYUI_URL).replace(/\/+$/, '');
  const publicUrl = (
    process.env.COMFYUI_PUBLIC_URL ||
    process.env.EXPO_PUBLIC_COMFYUI_URL ||
    internalUrl
  ).replace(/\/+$/, '');
  return { internalUrl, publicUrl };
}

export function normalizeAspectRatio(input: unknown): string {
  if (typeof input !== 'string') return '1:1';
  const trimmed = input.trim();
  if (/^\d+:\d+$/.test(trimmed)) {
    return trimmed;
  }
  return '1:1';
}

const ASPECT_RATIO_PRESETS: Record<string, string> = {
  '1:1': '1:1 (Square)',
  '4:5': '4:5 (Portrait)',
  '16:9': '16:9 (Widescreen)',
  '9:16': '9:16 (Portrait Widescreen)',
};

export function resolveComfyAspectRatio(input: unknown): string {
  const ratio = normalizeAspectRatio(input);
  return ASPECT_RATIO_PRESETS[ratio] || ASPECT_RATIO_PRESETS['1:1'];
}

export function resolveCanonicalModel(input: unknown): 'krea2' | 'flux-edit' | 'ideogram4' {
  const normalized = typeof input === 'string' ? input.toLowerCase().trim() : '';
  if (
    normalized === 'flux-edit' ||
    normalized === 'flux_edit' ||
    normalized === 'flux' ||
    normalized.includes('flux')
  ) {
    return 'flux-edit';
  }
  if (
    normalized === 'ideogram4' ||
    normalized === 'ideogram' ||
    normalized.includes('ideogram')
  ) {
    return 'ideogram4';
  }
  return 'krea2';
}

export function buildSpatialPrompt(
  basePrompt: string,
  canvasRegions: CanvasRegionInput[]
): string {
  const trimmedPrompt = basePrompt.trim();
  if (!Array.isArray(canvasRegions) || canvasRegions.length === 0) {
    return trimmedPrompt;
  }

  const regionLines: string[] = [];
  for (const region of canvasRegions) {
    const regPrompt = typeof region?.prompt === 'string' ? region.prompt.trim() : '';
    if (!regPrompt) continue;

    const rX = Math.max(0, Math.min(100, Number(region.x) || 0));
    const rY = Math.max(0, Math.min(100, Number(region.y) || 0));
    const rW = Math.max(1, Math.min(100, Number(region.width) || 20));
    const rH = Math.max(1, Math.min(100, Number(region.height) || 20));

    const posX = rX < 33 ? 'left' : rX < 66 ? 'center' : 'right';
    const posY = rY < 33 ? 'top' : rY < 66 ? 'middle' : 'bottom';

    regionLines.push(
      `- [Location: ${posY}-${posX} (x: ${Math.round(rX)}%, y: ${Math.round(rY)}%, width: ${Math.round(rW)}%, height: ${Math.round(rH)}%)]: ${regPrompt}`
    );
  }

  if (regionLines.length === 0) {
    return trimmedPrompt;
  }

  const header = trimmedPrompt ? `${trimmedPrompt}\n\n` : '';
  return `${header}Spatial composition & layout:\n${regionLines.join('\n')}`;
}

export function hasValidPromptOrRegions(
  prompt: unknown,
  canvasRegions: unknown
): boolean {
  const hasPrompt = typeof prompt === 'string' && prompt.trim().length > 0;
  const hasRegions =
    Array.isArray(canvasRegions) &&
    canvasRegions.some(
      (r) => typeof r?.prompt === 'string' && r.prompt.trim().length > 0
    );
  return hasPrompt || hasRegions;
}

export async function parseJsonBody(request: Request): Promise<Record<string, any>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new HttpError('Invalid JSON request body', 400);
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new HttpError('Request body must be a JSON object', 400);
  }
  return raw as Record<string, any>;
}

export function formatComfyQueueError(statusText: string, errorText: string): string {
  let detailedMsg = statusText || 'Bad response';
  try {
    const errorJson = JSON.parse(errorText);
    if (errorJson.error?.message) {
      detailedMsg = errorJson.error.message;
    }
    if (errorJson.node_errors && Object.keys(errorJson.node_errors).length > 0) {
      const nodeErrStr = Object.entries(errorJson.node_errors)
        .map(([nodeId, errObj]: [string, any]) => {
          const errMsgs = errObj.errors
            ?.map((e: any) => e.details || e.message)
            .filter(Boolean)
            .join(', ');
          return `Node ${nodeId} (${errObj.class_type}): ${errMsgs || 'validation error'}`;
        })
        .join('; ');
      detailedMsg += `: ${nodeErrStr}`;
    }
  } catch {
    if (errorText) detailedMsg += `: ${errorText}`;
  }
  return detailedMsg;
}

function wrapComfyFetchError(err: unknown, comfyUrl: string): never {
  if (err instanceof HttpError) throw err;
  if (err instanceof Error && err.name === 'AbortError') {
    throw new HttpError('Generation request was cancelled', 499);
  }
  const message = err instanceof Error ? err.message : String(err);
  const code = (err as any)?.cause?.code || (err as any)?.code;
  if (
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'ETIMEDOUT' ||
    message.toLowerCase().includes('fetch failed') ||
    message.toLowerCase().includes('connect')
  ) {
    throw new HttpError(
      `Cannot connect to ComfyUI at ${comfyUrl}. Make sure ComfyUI is running locally or configure COMFYUI_URL.`,
      503
    );
  }
  throw new HttpError(message || 'ComfyUI request failed', 502);
}

export function buildComfyImageUrl(
  publicUrl: string,
  imageData: ComfyOutputImage
): string {
  const params = new URLSearchParams({
    filename: imageData.filename,
    subfolder: imageData.subfolder || '',
    type: imageData.type || 'output',
  });
  return `${publicUrl}/view?${params.toString()}`;
}

export interface RunComfyWorkflowOptions {
  workflow: Record<string, any>;
  clientId: string;
  preferredNodeId?: string;
  ignoreNodeIds?: string[];
  signal?: AbortSignal;
  maxPollAttempts?: number;
  pollIntervalMs?: number;
}

export async function runComfyWorkflow({
  workflow,
  clientId,
  preferredNodeId,
  ignoreNodeIds = [],
  signal,
  maxPollAttempts = 120,
  pollIntervalMs = 1500,
}: RunComfyWorkflowOptions): Promise<string> {
  const { internalUrl, publicUrl } = getComfyUrls();

  let queueResponse: Response;
  try {
    queueResponse = await fetch(`${internalUrl}/prompt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: workflow, client_id: clientId }),
      signal,
    });
  } catch (err) {
    wrapComfyFetchError(err, internalUrl);
  }

  if (!queueResponse.ok) {
    const errorText = await queueResponse.text();
    const detailedMsg = formatComfyQueueError(queueResponse.statusText, errorText);
    throw new HttpError(`Failed to queue prompt in ComfyUI: ${detailedMsg}`, 502);
  }

  const queueData = await queueResponse.json();
  const promptId = queueData?.prompt_id;
  if (!promptId || typeof promptId !== 'string') {
    throw new HttpError('ComfyUI did not return a valid prompt_id', 502);
  }

  let historyData: any = null;
  for (let attempt = 0; attempt < maxPollAttempts; attempt++) {
    if (signal?.aborted) {
      throw new HttpError('Generation request was cancelled', 499);
    }

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, pollIntervalMs);
      if (signal) {
        const onAbort = () => {
          clearTimeout(timer);
          reject(new HttpError('Generation request was cancelled', 499));
        };
        signal.addEventListener('abort', onAbort, { once: true });
      }
    });

    try {
      const historyRes = await fetch(`${internalUrl}/history/${encodeURIComponent(promptId)}`, {
        signal,
      });
      if (!historyRes.ok) continue;
      const historyJson = await historyRes.json();
      if (historyJson && historyJson[promptId]) {
        historyData = historyJson[promptId];
        break;
      }
    } catch (err) {
      if (err instanceof HttpError || (err instanceof Error && err.name === 'AbortError')) {
        throw err;
      }
      // Retry on transient polling failures until maxPollAttempts is reached
    }
  }

  if (!historyData) {
    throw new HttpError('ComfyUI generation timed out waiting for output', 504);
  }

  if (historyData.status?.status_str === 'error') {
    const errorMessages = Array.isArray(historyData.status?.messages)
      ? historyData.status.messages
          .filter((m: any) => Array.isArray(m) && m[0] === 'execution_error')
          .map((m: any) => m[1]?.exception_message || 'Execution error')
      : [];
    throw new HttpError(
      errorMessages[0] || 'ComfyUI execution failed',
      502
    );
  }

  const outputs = historyData.outputs || {};
  let imageData: ComfyOutputImage | null = null;

  if (preferredNodeId && outputs[preferredNodeId]?.images?.length > 0) {
    imageData = outputs[preferredNodeId].images[0];
  }

  if (!imageData) {
    for (const nodeId of Object.keys(outputs)) {
      if (ignoreNodeIds.includes(nodeId)) continue;
      const classType = String(workflow[nodeId]?.class_type || '').toLowerCase();
      const title = String(workflow[nodeId]?._meta?.title || '').toLowerCase();
      if (
        classType.includes('sigmas') ||
        classType.includes('preview') ||
        title.includes('sigmas') ||
        title.includes('preview')
      ) {
        continue;
      }
      const images: ComfyOutputImage[] = outputs[nodeId]?.images || [];
      const saveImg = images.find((img) => {
        const fn = (img.filename || '').toLowerCase();
        return img.type === 'output' && !fn.includes('sigma') && !fn.includes('preview');
      });
      if (saveImg) {
        imageData = saveImg;
        break;
      }
    }
  }

  if (!imageData) {
    for (const nodeId of Object.keys(outputs)) {
      if (ignoreNodeIds.includes(nodeId)) continue;
      const images: ComfyOutputImage[] = outputs[nodeId]?.images || [];
      const validImg = images.find((img) => {
        const fn = (img.filename || '').toLowerCase();
        return !fn.includes('sigma') && !fn.includes('preview');
      });
      if (validImg) {
        imageData = validImg;
        break;
      }
    }
  }

  if (!imageData?.filename) {
    throw new HttpError('No output image returned from ComfyUI', 502);
  }

  return buildComfyImageUrl(publicUrl, imageData);
}

export function errorResponse(error: unknown, fallbackMessage: string): Response {
  const status = error instanceof HttpError ? error.status : 500;
  const message = error instanceof Error ? error.message : fallbackMessage;
  return Response.json(
    { success: false, error: message || fallbackMessage },
    { status }
  );
}
