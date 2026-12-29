import { FunctionsHttpError } from '@supabase/supabase-js';
import { AuthFormView, AuthSubmitResult } from '../../components/AuthFormView';
import { supabase } from '../../../lib/supabase';
import { triggerSuccessHaptic } from '../../lib/haptics';

function formatAuthError(message?: string): string {
  const raw = message || 'Unable to complete sign up right now.';
  const lower = raw.toLowerCase();
  if (lower.includes('fetch') || lower.includes('network')) {
    return 'Network error reaching authentication server. Check your internet connection and Supabase project status.';
  }
  return raw;
}

async function parseEdgeErrorPayload(
  error: unknown
): Promise<{ status: number; message?: string; code?: string } | null> {
  if (!(error instanceof FunctionsHttpError) || !error.context) {
    return null;
  }
  const response = error.context as Response;
  try {
    const payload = (await response.json()) as { error?: string; code?: string };
    return {
      status: response.status,
      message: payload?.error,
      code: payload?.code,
    };
  } catch {
    return { status: response.status };
  }
}

export default function SignUp() {
  const handleSignUp = async (cleanEmail: string, password: string): Promise<AuthSubmitResult> => {
    // Call server-side auto-signup Edge Function so new users are auto-confirmed without verification emails
    const { data: fnData, error: fnError } = await supabase.functions.invoke<{
      confirmed?: boolean;
      error?: string;
      code?: string;
    }>('auto-signup', {
      body: { email: cleanEmail, password },
    });

    if (!fnError && fnData?.confirmed) {
      const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (loginData?.session) {
        triggerSuccessHaptic();
        return { success: true };
      }
      return {
        success: false,
        errorMessage: formatAuthError(
          loginError?.message || 'Account created, but sign in failed. Try signing in.'
        ),
      };
    }

    const edgePayload = await parseEdgeErrorPayload(fnError);
    if (edgePayload?.status === 409 || edgePayload?.code === 'email_exists') {
      const { data: existingSignIn, error: existingErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (existingSignIn?.session) {
        triggerSuccessHaptic();
        return { success: true };
      }
      return {
        success: false,
        errorMessage:
          existingErr?.message && existingErr.message.toLowerCase().includes('email not confirmed')
            ? 'An account with this email already exists and is awaiting confirmation in Supabase.'
            : edgePayload.message || 'An account with this email already exists. Try signing in.',
      };
    }

    if (edgePayload && edgePayload.status < 500 && edgePayload.status !== 404) {
      return {
        success: false,
        errorMessage: formatAuthError(edgePayload.message),
      };
    }

    // Fallback to standard client signUp when the Edge Function is unavailable (e.g. custom Supabase instance)
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
    });

    if (error) {
      return {
        success: false,
        errorMessage: formatAuthError(error.message),
      };
    }

    if (data.session) {
      triggerSuccessHaptic();
      return { success: true };
    }

    const { data: immediateData, error: immediateError } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (immediateData?.session) {
      triggerSuccessHaptic();
      return { success: true };
    }

    const lowerImm = (immediateError?.message || '').toLowerCase();
    return {
      success: false,
      errorMessage: lowerImm.includes('email not confirmed')
        ? 'Account created, but Supabase still requires email confirmation. Turn off "Confirm email" in Supabase Dashboard → Authentication → Providers → Email.'
        : formatAuthError(immediateError?.message || 'Account created. Try signing in with your credentials.'),
    };
  };

  return (
    <AuthFormView
      mode="signup"
      heading="Create account"
      subtitle="Sign up with your email and password to start generating."
      submitLabel="Sign Up"
      passwordPlaceholder="Minimum 6 characters"
      passwordMinLength={6}
      passwordMinLengthMessage="Password must be at least 6 characters."
      footerPromptText="Already have an account?"
      footerActionText="Sign in"
      footerTarget="/(auth)/signin"
      activeHeading="Account active"
      activeSubtitlePrefix="Signed in as"
      onSubmitCredentials={handleSignUp}
    />
  );
}
