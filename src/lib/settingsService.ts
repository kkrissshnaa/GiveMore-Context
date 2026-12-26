import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface AppSettings {
  haptics: boolean;
  autoSave: boolean;
  defaultModel: 'krea2' | 'flux-edit' | 'ideogram4';
}

export const DEFAULT_SETTINGS: AppSettings = {
  haptics: true,
  autoSave: true,
  defaultModel: 'krea2',
};

const SETTINGS_KEY = '@givemore_app_settings_v1';

type SettingsListener = (settings: AppSettings) => void;
const listeners = new Set<SettingsListener>();

export function subscribeSettings(listener: SettingsListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function getSettings(): Promise<AppSettings> {
  if (Platform.OS === 'web' && typeof window === 'undefined') {
    return DEFAULT_SETTINGS;
  }
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings();
  const next: AppSettings = { ...current, ...partial };
  if (!(Platform.OS === 'web' && typeof window === 'undefined')) {
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch (err) {
      console.warn('Failed to persist settings:', err);
    }
  }
  listeners.forEach((listener) => listener(next));
  return next;
}
