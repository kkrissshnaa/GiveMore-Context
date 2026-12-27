import { router, useLocalSearchParams } from 'expo-router';
import { AuthFormView, AuthSubmitResult } from '../../components/AuthFormView';
import { supabase } from '../../../lib/supabase';
import { triggerSuccessHaptic } from '../../lib/haptics';

export default function SignIn() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();

  const handleSignIn = async (cleanEmail: string, password: string): Promise<AuthSubmitResult> => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      const lower = error.message.toLowerCase();
      if (lower.includes('email not confirmed')) {
        return {
          success: false,
          errorMessage:
            'Email not confirmed in Supabase. Disable "Confirm email" in Supabase Dashboard → Authentication → Providers → Email or verify your email.',
        };
      }
      if (lower.includes('fetch') || lower.includes('network')) {
        return {
          success: false,
          errorMessage:
            'Network error reaching authentication server. Check your internet connection and Supabase project status.',
        };
      }
      return { success: false, errorMessage: error.message };
    }

    if (data.session) {
      triggerSuccessHaptic();
      return { success: true };
    }

    return { success: false, errorMessage: 'Sign in did not return an active session.' };
  };

  return (
    <AuthFormView
      mode="signin"
      heading="Welcome back"
      subtitle="Sign in to generate images and sync your prompt history across devices."
      submitLabel="Sign In"
      passwordPlaceholder="Enter your password"
      passwordMinLength={1}
      passwordMinLengthMessage="Please enter your password."
      footerPromptText="New here?"
      footerActionText="Create an account"
      footerTarget="/(auth)/signup"
      activeHeading="Signed in"
      activeSubtitlePrefix="Active account:"
      showSignOutButton
      noticeBanner={
        reason === 'auth_required'
          ? {
              type: 'success',
              message: 'Please sign in or create an account before sending a prompt.',
            }
          : null
      }
      onBeforeNavigate={() => {
        if (reason) {
          router.setParams({ reason: undefined });
        }
      }}
      onSubmitCredentials={handleSignIn}
    />
  );
}
