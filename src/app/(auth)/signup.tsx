import { AuthFormView, AuthSubmitResult } from '../../components/AuthFormView';
import { supabase } from '../../../lib/supabase';
import { triggerSuccessHaptic } from '../../lib/haptics';

export default function SignUp() {
  const handleSignUp = async (cleanEmail: string, password: string): Promise<AuthSubmitResult> => {
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
    });

    if (error) {
      const lower = error.message.toLowerCase();
      return {
        success: false,
        errorMessage:
          lower.includes('fetch') || lower.includes('network')
            ? 'Network error reaching authentication server. Check your internet connection and Supabase project status.'
            : error.message,
      };
    }

    if (data.session) {
      triggerSuccessHaptic();
      return { success: true };
    }

    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (signInData?.session) {
        triggerSuccessHaptic();
        return { success: true };
      }
      return {
        success: false,
        errorMessage:
          signInError?.message || 'An account with this email already exists. Try signing in.',
      };
    }

    // Fallback in case Supabase auto-confirmed without immediately returning a session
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
        ? 'Account created, but Supabase still requires email confirmation. Turn off "Confirm email" in Supabase Dashboard → Authentication → Providers → Email to enter immediately without verification.'
        : immediateError?.message || 'Account created. Try signing in with your credentials.',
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
