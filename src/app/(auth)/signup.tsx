import { useState } from 'react';
import { Text, View, TextInput, TouchableOpacity, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { AestheticBackdrop } from '../../components/AestheticBackdrop';
import { supabase } from '../../../lib/supabase';

export default function SignUp() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSignUp = async () => {
    if (!email.trim() || password.length < 6) {
      setStatus('Enter a valid email and password (at least 6 characters).');
      return;
    }
    setLoading(true);
    setStatus(null);
    try {
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) {
        setStatus(error.message);
      } else {
        setStatus('Check your inbox to confirm your account.');
      }
    } catch (err: any) {
      setStatus(err?.message || 'Unable to create account right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AestheticBackdrop style={{ paddingTop: insets.top, paddingHorizontal: 16 }}>
      <View className="flex-1 justify-center w-full max-w-[420px] self-center">
        <TouchableOpacity
          onPress={() => router.replace('/')}
          className="flex-row items-center gap-2 mb-6 self-start px-3 py-1.5 rounded-full bg-white/10 border border-white/15"
        >
          <Feather name="arrow-left" size={14} color="#b2ff59" />
          <Text className="text-white text-xs font-semibold font-sans">Back to Studio</Text>
        </TouchableOpacity>

        <View className="p-6 rounded-[28px] bg-[#091209]/90 border border-white/20 shadow-2xl">
          <Text className="text-[11px] font-bold tracking-widest uppercase text-[#b2ff59] font-mono mb-1">
            GiveMore-Context
          </Text>
          <Text className="text-2xl font-bold text-white font-display mb-1">Create account</Text>
          <Text className="text-xs text-[#9ca3af] font-sans mb-6">
            Save generations, spatial compositions, and custom presets in the cloud.
          </Text>

          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#8a8385] mb-1.5 font-display">
            Email
          </Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@studio.dev"
            placeholderTextColor="#6b7280"
            autoCapitalize="none"
            keyboardType="email-address"
            className="px-4 py-3 rounded-2xl bg-white/5 border border-white/15 text-white text-sm mb-4 font-sans"
            style={Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null}
          />

          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#8a8385] mb-1.5 font-display">
            Password
          </Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Minimum 6 characters"
            placeholderTextColor="#6b7280"
            secureTextEntry
            className="px-4 py-3 rounded-2xl bg-white/5 border border-white/15 text-white text-sm mb-4 font-sans"
            style={Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null}
          />

          {status && (
            <Text className="text-[#b2ff59] text-xs font-sans mb-3">{status}</Text>
          )}

          <TouchableOpacity
            onPress={() => void handleSignUp()}
            disabled={loading}
            className="py-3.5 rounded-full bg-[#b2ff59] items-center justify-center mb-4"
          >
            <Text className="text-[#0b1405] text-sm font-bold font-display">
              {loading ? 'Creating account...' : 'Create Account'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.push('/(auth)/signin')} className="items-center">
            <Text className="text-xs text-[#9ca3af] font-sans">
              Already have an account? <Text className="text-[#b2ff59] font-bold">Sign in</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </AestheticBackdrop>
  );
}
