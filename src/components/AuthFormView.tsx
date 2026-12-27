import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Pressable,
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
import { router, useFocusEffect } from 'expo-router';
import type { Session } from '@supabase/supabase-js';
import { AestheticBackdrop } from './AestheticBackdrop';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import {
  triggerLightHaptic,
  triggerMediumHaptic,
  triggerSelectionHaptic,
  triggerWarningHaptic,
} from '../lib/haptics';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface AuthStatusBanner {
  type: 'error' | 'success';
  message: string;
}

export interface AuthSubmitResult {
  success: boolean;
  errorMessage?: string;
}

interface AuthFormViewProps {
  mode: 'signin' | 'signup';
  heading: string;
  subtitle: string;
  submitLabel: string;
  passwordPlaceholder: string;
  passwordMinLength?: number;
  passwordMinLengthMessage?: string;
  footerPromptText: string;
  footerActionText: string;
  footerTarget: '/(auth)/signin' | '/(auth)/signup';
  noticeBanner?: AuthStatusBanner | null;
  activeHeading: string;
  activeSubtitlePrefix: string;
  showSignOutButton?: boolean;
  onBeforeNavigate?: () => void;
  onSubmitCredentials: (email: string, password: string) => Promise<AuthSubmitResult>;
}

/**
 * Shared responsive authentication layout for Sign In and Sign Up screens.
 * Handles edge-to-edge keyboard padding/auto-scroll and resets typed
 * credentials cleanly across logins, sign-outs, and drawer screen blurs.
 */
export function AuthFormView({
  mode,
  heading,
  subtitle,
  submitLabel,
  passwordPlaceholder,
  passwordMinLength = 1,
  passwordMinLengthMessage = 'Please enter your password.',
  footerPromptText,
  footerActionText,
  footerTarget,
  noticeBanner,
  activeHeading,
  activeSubtitlePrefix,
  showSignOutButton = false,
  onBeforeNavigate,
  onSubmitCredentials,
}: AuthFormViewProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isCompactWidth = width < 380;
  const isShortViewport = height < 620;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<AuthStatusBanner | null>(null);
  const [loading, setLoading] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [formKey, setFormKey] = useState(0);

  const passwordInputRef = useRef<TextInput | null>(null);
  const scrollViewRef = useRef<ScrollView | null>(null);
  const focusedFieldRef = useRef<'email' | 'password' | null>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousSessionRef = useRef<Session | null>(null);
  const fieldOffsetsRef = useRef({ cardY: 0, emailY: 0 });

  const resetCredentials = useCallback((nextStatus: AuthStatusBanner | null = null) => {
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setStatus(nextStatus);
    setFocusedField(null);
    focusedFieldRef.current = null;
    // Remount inputs with a new key so native/web fields never retain stale buffers after sign-out.
    setFormKey((prev) => prev + 1);
  }, []);

  const scheduleScrollToField = useCallback(
    (field: 'email' | 'password' | null) => {
      if (!field) return;
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
      }
      scrollTimerRef.current = setTimeout(
        () => {
          if (field === 'password') {
            scrollViewRef.current?.scrollToEnd({ animated: true });
            return;
          }
          const targetY =
            height < 540
              ? Math.max(fieldOffsetsRef.current.cardY + fieldOffsetsRef.current.emailY - 12, 0)
              : Math.max(fieldOffsetsRef.current.cardY - 8, 0);
          scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
        },
        Platform.OS === 'ios' ? 60 : 90
      );
    },
    [height]
  );

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const nextSession = data.session ?? null;
      previousSessionRef.current = nextSession;
      setSession(nextSession);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      const normalizedSession = nextSession ?? null;
      const wasSignedIn = previousSessionRef.current !== null;
      previousSessionRef.current = normalizedSession;
      setSession(normalizedSession);

      if (event === 'SIGNED_OUT' || event === 'SIGNED_IN' || (wasSignedIn && !normalizedSession)) {
        setEmail('');
        setPassword('');
        setShowPassword(false);
        setFocusedField(null);
        focusedFieldRef.current = null;
        setFormKey((prev) => prev + 1);
        setStatus((prev) =>
          event === 'SIGNED_OUT' && prev?.message === 'Signed out.' ? prev : null
        );
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, () => {
      setIsKeyboardVisible(true);
      scheduleScrollToField(focusedFieldRef.current);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setIsKeyboardVisible(false);
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
      }
      scrollTimerRef.current = setTimeout(() => {
        if (!focusedFieldRef.current) {
          scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        }
      }, 50);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
    };
  }, [scheduleScrollToField]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setIsKeyboardVisible(Keyboard.isVisible());

      if (isSupabaseConfigured) {
        void supabase.auth.getSession().then(({ data }) => {
          if (!active) return;
          const nextSession = data.session ?? null;
          const wasSignedIn = previousSessionRef.current !== null;
          previousSessionRef.current = nextSession;
          setSession(nextSession);
          if (wasSignedIn && !nextSession) {
            resetCredentials(null);
          }
        });
      }

      return () => {
        active = false;
        if (scrollTimerRef.current) {
          clearTimeout(scrollTimerRef.current);
          scrollTimerRef.current = null;
        }
        Keyboard.dismiss();
        setIsKeyboardVisible(false);
        resetCredentials(null);
        scrollViewRef.current?.scrollTo({ y: 0, animated: false });
      };
    }, [resetCredentials])
  );

  const handleFieldFocus = (field: 'email' | 'password') => {
    focusedFieldRef.current = field;
    setFocusedField(field);
    if (isKeyboardVisible || Platform.OS === 'web') {
      scheduleScrollToField(field);
    }
  };

  const handleFieldBlur = (field: 'email' | 'password') => {
    if (focusedFieldRef.current === field) {
      focusedFieldRef.current = null;
      setFocusedField(null);
    }
  };

  const handleSubmit = async () => {
    const cleanEmail = email.trim().toLowerCase();

    if (!isSupabaseConfigured) {
      triggerWarningHaptic();
      setStatus({
        type: 'error',
        message:
          'Supabase is not configured. Check EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY in .env.',
      });
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      triggerWarningHaptic();
      setStatus({ type: 'error', message: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < passwordMinLength) {
      triggerWarningHaptic();
      setStatus({ type: 'error', message: passwordMinLengthMessage });
      return;
    }

    Keyboard.dismiss();
    triggerMediumHaptic();
    setLoading(true);
    setStatus(null);

    try {
      const result = await onSubmitCredentials(cleanEmail, password);
      if (result.success) {
        resetCredentials(null);
        onBeforeNavigate?.();
        router.replace('/');
        return;
      }

      triggerWarningHaptic();
      if (result.errorMessage) {
        setStatus({ type: 'error', message: result.errorMessage });
      }
    } catch (err: unknown) {
      triggerWarningHaptic();
      const msg = err instanceof Error ? err.message : String(err || '');
      setStatus({
        type: 'error',
        message: msg.toLowerCase().includes('fetch')
          ? 'Could not connect to Supabase Auth. Check your network connection or project URL.'
          : msg || 'Unable to complete authentication right now.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    triggerLightHaptic();
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
    } finally {
      previousSessionRef.current = null;
      setSession(null);
      resetCredentials({ type: 'success', message: 'Signed out.' });
      setSigningOut(false);
    }
  };

  const handleNavigateBack = () => {
    triggerLightHaptic();
    Keyboard.dismiss();
    onBeforeNavigate?.();
    resetCredentials(null);
    router.replace('/');
  };

  const handleSwitchMode = () => {
    triggerSelectionHaptic();
    Keyboard.dismiss();
    onBeforeNavigate?.();
    resetCredentials(null);
    router.replace(footerTarget);
  };

  const denseLayout = isKeyboardVisible || isShortViewport;
  const webInputReset = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;
  const activeBanner = status || noticeBanner || null;

  return (
    <AestheticBackdrop style={{ flex: 1 }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
        enabled={Platform.OS !== 'web'}
      >
        <ScrollView
          ref={scrollViewRef}
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            denseLayout && styles.scrollContentTopAligned,
            {
              paddingTop: insets.top + (denseLayout ? 8 : 16),
              paddingBottom: isKeyboardVisible ? 16 : Math.max(insets.bottom, 16) + 16,
              paddingHorizontal: isCompactWidth ? 14 : 20,
            },
          ]}
        >
          <Pressable
            accessible={false}
            onPress={() => {
              if (Platform.OS !== 'web') {
                Keyboard.dismiss();
              }
            }}
            style={[styles.dismissBackdrop, denseLayout && styles.scrollContentTopAligned]}
          >
            <View style={styles.container}>
              <TouchableOpacity
                onPress={handleNavigateBack}
                activeOpacity={0.75}
                style={[styles.backButton, denseLayout && styles.backButtonCompact]}
              >
                <Feather name="arrow-left" size={14} color="#b2ff59" />
                <Text style={styles.backButtonText}>Back to Studio</Text>
              </TouchableOpacity>

              <View
                onLayout={(e) => {
                  fieldOffsetsRef.current.cardY = e.nativeEvent.layout.y;
                }}
                style={[
                  styles.glassCard,
                  (isCompactWidth || denseLayout) && styles.glassCardCompact,
                ]}
              >
                <Text style={styles.brandTag}>GIVEMORE-CONTEXT</Text>

                {session ? (
                  <>
                    <Text style={styles.heading}>{activeHeading}</Text>
                    <Text style={styles.subtitle}>
                      {activeSubtitlePrefix} {session.user?.email || 'authenticated user'}
                    </Text>

                    <TouchableOpacity
                      onPress={handleNavigateBack}
                      activeOpacity={0.85}
                      style={[
                        styles.primaryButton,
                        !showSignOutButton && { marginBottom: 0 },
                      ]}
                    >
                      <Text style={styles.primaryButtonText}>Continue to Studio</Text>
                    </TouchableOpacity>

                    {showSignOutButton && (
                      <TouchableOpacity
                        onPress={() => void handleSignOut()}
                        disabled={signingOut}
                        activeOpacity={0.8}
                        style={[styles.secondaryButton, signingOut && styles.buttonDisabled]}
                      >
                        {signingOut ? (
                          <ActivityIndicator size="small" color="#ffffff" />
                        ) : (
                          <Text style={styles.secondaryButtonText}>Sign Out</Text>
                        )}
                      </TouchableOpacity>
                    )}
                  </>
                ) : (
                  <View key={`auth-fields-${formKey}`}>
                    <Text style={styles.heading}>{heading}</Text>
                    <Text style={[styles.subtitle, denseLayout && styles.subtitleCompact]}>
                      {subtitle}
                    </Text>

                    {activeBanner && (
                      <View
                        style={[
                          styles.statusBanner,
                          activeBanner.type === 'error'
                            ? styles.statusError
                            : styles.statusSuccess,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusText,
                            { color: activeBanner.type === 'error' ? '#fecaca' : '#d8fcda' },
                          ]}
                        >
                          {activeBanner.message}
                        </Text>
                      </View>
                    )}

                    <View
                      onLayout={(e) => {
                        fieldOffsetsRef.current.emailY = e.nativeEvent.layout.y;
                      }}
                    >
                      <Text style={styles.fieldLabel}>EMAIL</Text>
                      <View
                        style={[
                          styles.inputWrap,
                          denseLayout && styles.inputWrapCompact,
                          focusedField === 'email' && styles.inputWrapFocused,
                        ]}
                      >
                        <Feather name="mail" size={16} color="#b2ff59" style={styles.inputIcon} />
                        <TextInput
                          key={`email-${mode}-${formKey}`}
                          value={email}
                          onChangeText={setEmail}
                          onFocus={() => handleFieldFocus('email')}
                          onBlur={() => handleFieldBlur('email')}
                          placeholder="you@studio.dev"
                          placeholderTextColor="rgba(255, 255, 255, 0.45)"
                          autoCapitalize="none"
                          autoCorrect={false}
                          autoComplete="off"
                          textContentType="none"
                          importantForAutofill="no"
                          keyboardType="email-address"
                          keyboardAppearance="dark"
                          returnKeyType="next"
                          submitBehavior="submit"
                          onSubmitEditing={() => passwordInputRef.current?.focus()}
                          style={[styles.input, webInputReset]}
                        />
                      </View>
                    </View>

                    <Text style={styles.fieldLabel}>PASSWORD</Text>
                    <View
                      style={[
                        styles.inputWrap,
                        denseLayout && styles.inputWrapCompact,
                        focusedField === 'password' && styles.inputWrapFocused,
                      ]}
                    >
                      <Feather name="lock" size={16} color="#b2ff59" style={styles.inputIcon} />
                      <TextInput
                        key={`password-${mode}-${formKey}`}
                        ref={passwordInputRef}
                        value={password}
                        onChangeText={setPassword}
                        onFocus={() => handleFieldFocus('password')}
                        onBlur={() => handleFieldBlur('password')}
                        placeholder={passwordPlaceholder}
                        placeholderTextColor="rgba(255, 255, 255, 0.45)"
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="off"
                        textContentType="none"
                        importantForAutofill="no"
                        keyboardAppearance="dark"
                        returnKeyType="done"
                        submitBehavior="blurAndSubmit"
                        onSubmitEditing={() => void handleSubmit()}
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

                    <TouchableOpacity
                      onPress={() => void handleSubmit()}
                      disabled={loading}
                      activeOpacity={0.85}
                      style={[
                        styles.primaryButton,
                        denseLayout && styles.primaryButtonCompact,
                        loading && styles.buttonDisabled,
                      ]}
                    >
                      {loading ? (
                        <ActivityIndicator size="small" color="#0b1405" />
                      ) : (
                        <Text style={styles.primaryButtonText}>{submitLabel}</Text>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity onPress={handleSwitchMode} style={styles.footerLinkWrap}>
                      <Text style={styles.footerText}>
                        {footerPromptText}{' '}
                        <Text style={styles.footerLink}>{footerActionText}</Text>
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          </Pressable>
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
  scrollContentTopAligned: {
    justifyContent: 'flex-start',
  },
  dismissBackdrop: {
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
  backButtonCompact: {
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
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
  subtitleCompact: {
    marginBottom: 14,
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
  inputWrapCompact: {
    marginBottom: 12,
    minHeight: 44,
  },
  inputWrapFocused: {
    borderColor: 'rgba(178, 255, 89, 0.75)',
    backgroundColor: 'rgba(178, 255, 89, 0.08)',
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
    marginBottom: 14,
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
  primaryButton: {
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: '#b2ff59',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    boxShadow: '0px 0px 20px rgba(178, 255, 89, 0.35)',
  },
  primaryButtonCompact: {
    paddingVertical: 12,
    marginBottom: 12,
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
