import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const CustomStorage = {
  getItem: (key: string) => {
    if (Platform.OS === 'web' && typeof window === 'undefined') return Promise.resolve(null);
    return AsyncStorage.getItem(key);
  },
  setItem: (key: string, value: string) => {
    if (Platform.OS === 'web' && typeof window === 'undefined') return Promise.resolve();
    return AsyncStorage.setItem(key, value);
  },
  removeItem: (key: string) => {
    if (Platform.OS === 'web' && typeof window === 'undefined') return Promise.resolve();
    return AsyncStorage.removeItem(key);
  },
};

const rawSupabaseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim();
const rawSupabaseKey = (process.env.EXPO_PUBLIC_SUPABASE_KEY || '').trim();

export const isSupabaseConfigured =
  /^https?:\/\//i.test(rawSupabaseUrl) && rawSupabaseKey.length > 0;

// Fallback dummy values prevent module-level crash when env vars are missing
const clientUrl = isSupabaseConfigured ? rawSupabaseUrl : 'https://placeholder.supabase.co';
const clientKey = isSupabaseConfigured ? rawSupabaseKey : 'placeholder-anon-key';

export const supabase = createClient(clientUrl, clientKey, {
  auth: {
    storage: CustomStorage,
    autoRefreshToken: isSupabaseConfigured,
    persistSession: isSupabaseConfigured,
    detectSessionInUrl: Platform.OS === 'web',
  },
});
