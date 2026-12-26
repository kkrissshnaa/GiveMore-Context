import { useState, useEffect, useRef } from 'react';
import {
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  useWindowDimensions,
  Keyboard,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import type { Session } from '@supabase/supabase-js';
import { AestheticBackdrop } from '../../components/AestheticBackdrop';
import { supabase, isSupabaseConfigured } from '../../../lib/supabase';
import {
  triggerLightHaptic,
  triggerMediumHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '../../lib/haptics';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignIn() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompact = width < 380;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<{ type: 'error' | 'success'; message: string } | null>(null);
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [session, setSession] = useState<Session | null>(null);

  const passwordInputRef = useRef<TextInput | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session ?? null);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSignIn = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!isSupabaseConfigured) {
      triggerWarningHaptic();
      setStatus({
        type: 'error',
        message: 'Supabase is not configured. Check EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY in .env.',
      });
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      triggerWarningHaptic();
      setStatus({ type: 'error', message: 'Please enter a valid email address.' });
      return;
    }
    if (!password) {
      triggerWarningHaptic();
      setStatus({ type: 'error', message: 'Please enter your password.' });
      return;
    }

    Keyboard.dismiss();
    triggerMediumHaptic();
    setLoading(true);
    setStatus(null);
    setNeedsEmailConfirm(false);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) {
        triggerWarningHaptic();
        const lower = error.message.toLowerCase();
        if (lower.includes('email not confirmed')) {
          setNeedsEmailConfirm(true);
          setStatus({
            type: 'error',
            message: 'Your email is not confirmed yet. Check your inbox or resend the verification email below.',
          });
        } else if (lower.includes('fetch') || lower.includes('network')) {
          setStatus({
            type: 'error',
            message: 'Network error reaching authentication server. Check your internet connection and Supabase project status.',
          });
        } else {
          setStatus({ type: 'error', message: error.message });
        }
      } else if (data.session) {
        triggerSuccessHaptic();
        router.replace('/');
      } else {
        triggerWarningHaptic();
        setStatus({ type: 'error', message: 'Sign in did not return an active session.' });
      }
    } catch (err: any) {
      triggerWarningHaptic();
      const msg = String(err?.message || '');
      setStatus({
        type: 'error',
        message: msg.toLowerCase().includes('fetch')
          ? 'Could not connect to Supabase Auth. Check your network connection or project URL.'
          : msg || 'Unable to sign in right now.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) return;
    triggerLightHaptic();
    setResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: cleanEmail,
      });
      if (error) {
        triggerWarningHaptic();
        setStatus({ type: 'error', message: error.message });
      } else {
        triggerSuccessHaptic();
        setNeedsEmailConfirm(false);
        setStatus({
          type: 'success',
          message: `Verification email resent to ${cleanEmail}.`,
        });
      }
    } catch (err: any) {
      triggerWarningHaptic();
      setStatus({ type: 'error', message: err?.message || 'Failed to resend confirmation email.' });
    } finally {
      setResending(false);
    }
  };

  const handleSignOut = async () => {
    triggerLightHaptic();
    await supabase.auth.signOut();
    setSession(null);
    setStatus({ type: 'success', message: 'Signed out.' });
  };

  const webInputReset = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

  return (
    <AestheticBackdrop style={{ flex: 1 }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: insets.top + 16,
              paddingBottom: insets.bottom + 24,
              paddingHorizontal: isCompact ? 14 : 20,
            },
          ]}
        >
          <View style={styles.container}>
            <TouchableOpacity
              onPress={() => {
                triggerLightHaptic();
                router.replace('/');
              }}
              activeOpacity={0.75}
              style={styles.backButton}
            >
              <Feather name="arrow-left" size={14} color="#b2ff59" />
              <Text style={styles.backButtonText}>Back to Studio</Text>
            </TouchableOpacity>

            <View style={[styles.glassCard, isCompact && styles.glassCardCompact]}>
              <Text style={styles.brandTag}>GIVEMORE-CONTEXT</Text>

              {session ? (
                <>
                  <Text style={styles.heading}>Signed in</Text>
                  <Text style={styles.subtitle}>
                    Active account: {session.user?.email || 'Authenticated user'}
                  </Text>

                  <TouchableOpacity
                    onPress={() => {
                      triggerLightHaptic();
                      router.replace('/');
                    }}
                    activeOpacity={0.85}
                    style={styles.primaryButton}
                  >
                    <Text style={styles.primaryButtonText}>Continue to Studio</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => void handleSignOut()}
                    activeOpacity={0.8}
                    style={styles.secondaryButton}
                  >
                    <Text style={styles.secondaryButtonText}>Sign Out</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={styles.heading}>Welcome back</Text>
                  <Text style={styles.subtitle}>
                    Sign in to sync your prompt history and canvas layouts across devices.
                  </Text>

                  <Text style={styles.fieldLabel}>EMAIL</Text>
                  <View style={styles.inputWrap}>
                    <Feather name="mail" size={16} color="#b2ff59" style={styles.inputIcon} />
                    <TextInput
                      value={email}
                      onChangeText={setEmail}
                      placeholder="you@studio.dev"
                      placeholderTextColor="rgba(255, 255, 255, 0.45)"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                      keyboardType="email-address"
                      returnKeyType="next"
                      onSubmitEditing={() => passwordInputRef.current?.focus()}
                      style={[styles.input, webInputReset]}
                    />
                  </View>

                  <Text style={styles.fieldLabel}>PASSWORD</Text>
                  <View style={styles.inputWrap}>
                    <Feather name="lock" size={16} color="#b2ff59" style={styles.inputIcon} />
                    <TextInput
                      ref={passwordInputRef}
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Enter your password"
                      placeholderTextColor="rgba(255, 255, 255, 0.45)"
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoComplete="password"
                      returnKeyType="done"
                      onSubmitEditing={() => void handleSignIn()}
                      style={[styles.input, webInputReset]}
                    />
                    <TouchableOpacity
                      onPress={() => {
                        triggerSelectionHaptic();
                        setShowPassword((prev) => !prev);
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={styles.eyeButton}
                    >
                      <Feather
                        name={showPassword ? 'eye-off' : 'eye'}
                        size={16}
                        color="rgba(216, 252, 218, 0.75)"
                      />
                    </TouchableOpacity>
                  </View>

                  {status && (
                    <View
                      style={[
                        styles.statusBanner,
                        status.type === 'error' ? styles.statusError : styles.statusSuccess,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          { color: status.type === 'error' ? '#fecaca' : '#d8fcda' },
                        ]}
                      >
                        {status.message}
                      </Text>
                      {needsEmailConfirm && (
                        <TouchableOpacity
                          onPress={() => void handleResendConfirmation()}
                          disabled={resending}
                          style={styles.resendLink}
                        >
                          <Text style={styles.resendLinkText}>
                            {resending ? 'Sending...' : 'Resend verification email'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  <TouchableOpacity
                    onPress={() => void handleSignIn()}
                    disabled={loading}
                    activeOpacity={0.85}
                    style={[styles.primaryButton, loading && styles.buttonDisabled]}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#0b1405" />
                    ) : (
                      <Text style={styles.primaryButtonText}>Sign In</Text>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => {
                      triggerSelectionHaptic();
                      router.replace('/(auth)/signup');
                    }}
                    style={styles.footerLinkWrap}
                  >
                    <Text style={styles.footerText}>
                      New here? <Text style={styles.footerLink}>Create an account</Text>
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </AestheticBackdrop>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  backButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  glassCard: {
    padding: 24,
    borderRadius: 28,
    backgroundColor: 'rgba(8, 15, 9, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    boxShadow: '0px 16px 40px rgba(0, 0, 0, 0.6)',
    elevation: 10,
  },
  glassCardCompact: {
    padding: 18,
    borderRadius: 24,
  },
  brandTag: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: '#b2ff59',
    fontFamily: 'monospace',
    marginBottom: 4,
  },
  heading: {
    fontSize: 24,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(216, 252, 218, 0.82)',
    marginBottom: 22,
  },
  fieldLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: 'rgba(216, 252, 218, 0.78)',
    marginBottom: 6,
    fontFamily: 'monospace',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 14,
    marginBottom: 16,
    minHeight: 48,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: '#ffffff',
    fontSize: 14,
    paddingVertical: 11,
  },
  eyeButton: {
    paddingLeft: 8,
    paddingVertical: 6,
  },
  statusBanner: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
  },
  statusError: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderColor: 'rgba(248, 113, 113, 0.4)',
  },
  statusSuccess: {
    backgroundColor: 'rgba(178, 255, 89, 0.14)',
    borderColor: 'rgba(178, 255, 89, 0.4)',
  },
  statusText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  resendLink: {
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  resendLinkText: {
    color: '#b2ff59',
    fontSize: 12,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  primaryButton: {
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: '#b2ff59',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    boxShadow: '0px 0px 20px rgba(178, 255, 89, 0.35)',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    color: '#0b1405',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryButton: {
    paddingVertical: 13,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '600',
  },
  footerLinkWrap: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  footerText: {
    fontSize: 12.5,
    color: 'rgba(216, 252, 218, 0.8)',
  },
  footerLink: {
    color: '#b2ff59',
    fontWeight: '700',
  },
});
