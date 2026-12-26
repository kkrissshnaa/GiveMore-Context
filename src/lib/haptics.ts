import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { getSettings, subscribeSettings } from './settingsService';

let hapticsEnabled = true;
let initialized = false;

function ensureInitialized() {
  if (initialized) return;
  initialized = true;
  void getSettings().then((s) => {
    hapticsEnabled = s.haptics;
  });
  subscribeSettings((s) => {
    hapticsEnabled = s.haptics;
  });
}

export function setHapticsEnabledCache(enabled: boolean) {
  initialized = true;
  hapticsEnabled = enabled;
}

export function triggerLightHaptic() {
  ensureInitialized();
  if (!hapticsEnabled || Platform.OS === 'web') return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function triggerMediumHaptic() {
  ensureInitialized();
  if (!hapticsEnabled || Platform.OS === 'web') return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

export function triggerSelectionHaptic() {
  ensureInitialized();
  if (!hapticsEnabled || Platform.OS === 'web') return;
  void Haptics.selectionAsync().catch(() => {});
}

export function triggerSuccessHaptic() {
  ensureInitialized();
  if (!hapticsEnabled || Platform.OS === 'web') return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function triggerWarningHaptic() {
  ensureInitialized();
  if (!hapticsEnabled || Platform.OS === 'web') return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
}
