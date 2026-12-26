// app/api/generation+api.ts
import { POST as handleKrea2 } from './krea2+api';
import { POST as handleFluxEdit } from './flux_edit+api';
import { POST as handleIdeogram4 } from './ideogram4+api';
import { errorResponse, parseJsonBody, resolveCanonicalModel } from '../../lib/comfyui';

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    const model = resolveCanonicalModel(body.model);

    if (model === 'flux-edit') {
      return await handleFluxEdit(request, body);
    }
    if (model === 'ideogram4') {
      return await handleIdeogram4(request, body);
    }
    return await handleKrea2(request, body);
  } catch (error) {
    console.error('Generation dispatcher error:', error);
    return errorResponse(error, 'Routing error');
  }
}
