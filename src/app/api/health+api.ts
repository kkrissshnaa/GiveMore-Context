// app/api/health+api.ts
import { getComfyUrls } from '../../lib/comfyui';

export async function GET() {
  const { internalUrl } = getComfyUrls();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1500);

  try {
    const res = await fetch(`${internalUrl}/system_stats`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);

    return Response.json({
      ok: true,
      comfyui: {
        connected: res.ok,
        url: internalUrl,
        status: res.status,
      },
      models: ['krea2', 'flux-edit', 'ideogram4'],
    });
  } catch {
    clearTimeout(timeout);
    return Response.json({
      ok: true,
      comfyui: {
        connected: false,
        url: internalUrl,
      },
      models: ['krea2', 'flux-edit', 'ideogram4'],
    });
  }
}
