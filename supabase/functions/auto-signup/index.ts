import { createClient } from 'npm:@supabase/supabase-js@2';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function getAdminSecretKey(): string | undefined {
  const legacyKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacyKey) return legacyKey;

  const secretKeysRaw = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (!secretKeysRaw) return undefined;

  try {
    const parsed = JSON.parse(secretKeysRaw) as Record<string, string>;
    return parsed?.default || Object.values(parsed || {})[0];
  } catch {
    return undefined;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = getAdminSecretKey();
  if (!supabaseUrl || !serviceKey) {
    return jsonResponse({ error: 'Auth service environment is not configured' }, 500);
  }

  let body: { email?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!EMAIL_REGEX.test(email)) {
    return jsonResponse({ error: 'Please enter a valid email address.' }, 400);
  }
  if (password.length < 6 || password.length > 72) {
    return jsonResponse(
      { error: 'Password must be between 6 and 72 characters.' },
      400
    );
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (error) {
    const msg = error.message || 'Unable to create account.';
    const isDuplicate =
      error.code === 'email_exists' ||
      error.status === 422 ||
      /already.*(registered|exists|been registered)/i.test(msg);

    if (isDuplicate) {
      return jsonResponse(
        {
          error: 'An account with this email already exists. Try signing in.',
          code: 'email_exists',
        },
        409
      );
    }

    return jsonResponse({ error: msg }, error.status || 400);
  }

  if (!data?.user) {
    return jsonResponse({ error: 'Account creation did not return a user record.' }, 500);
  }

  return jsonResponse({
    confirmed: true,
    user: {
      id: data.user.id,
      email: data.user.email,
    },
  });
});
