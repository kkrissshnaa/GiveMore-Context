import {
  Text,
  View,
  TouchableOpacity,
  Switch,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState, useEffect, useCallback } from 'react';
import { useNavigation } from 'expo-router';
import { AestheticBackdrop } from '../../components/AestheticBackdrop';
import { AppSettings, DEFAULT_SETTINGS, getSettings, saveSettings } from '../../lib/settingsService';
import { clearChats } from '../../lib/chatService';
import { chatEvents } from '../../lib/chatEvents';
import {
  setHapticsEnabledCache,
  triggerLightHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '../../lib/haptics';

interface BackendHealth {
  loading: boolean;
  connected: boolean | null;
  url: string;
}

export default function Settings() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [clearedBanner, setClearedBanner] = useState(false);
  const [health, setHealth] = useState<BackendHealth>({
    loading: true,
    connected: null,
    url: 'http://127.0.0.1:8188',
  });

  const checkBackendHealth = useCallback(async () => {
    triggerLightHaptic();
    setHealth((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      setHealth({
        loading: false,
        connected: Boolean(data?.comfyui?.connected),
        url: data?.comfyui?.url || 'http://127.0.0.1:8188',
      });
    } catch {
      setHealth((prev) => ({ ...prev, loading: false, connected: false }));
    }
  }, []);

  useEffect(() => {
    let active = true;
    void getSettings().then((s) => {
      if (active) {
        setSettings(s);
        setHapticsEnabledCache(s.haptics);
      }
    });
    void fetch('/api/health')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setHealth({
          loading: false,
          connected: Boolean(data?.comfyui?.connected),
          url: data?.comfyui?.url || 'http://127.0.0.1:8188',
        });
      })
      .catch(() => {
        if (!active) return;
        setHealth((prev) => ({ ...prev, loading: false, connected: false }));
      });
    return () => {
      active = false;
    };
  }, []);

  const updateSetting = async <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    if (key === 'haptics') {
      setHapticsEnabledCache(Boolean(value));
      if (value) triggerSuccessHaptic();
    } else {
      triggerSelectionHaptic();
    }
    const next = await saveSettings({ [key]: value });
    setSettings(next);
  };

  const handleClearHistory = async () => {
    triggerWarningHaptic();
    await clearChats();
    chatEvents.emitChatsCleared();
    setClearedBanner(true);
    setTimeout(() => setClearedBanner(false), 2500);
  };

  const toggleDrawer = () => {
    triggerLightHaptic();
    const parent = navigation.getParent() as any;
    if (parent?.toggleDrawer) {
      parent.toggleDrawer();
    } else if ((navigation as any).toggleDrawer) {
      (navigation as any).toggleDrawer();
    }
  };

  return (
    <AestheticBackdrop style={{ flex: 1 }}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + 10,
          paddingHorizontal: 14,
          paddingBottom: insets.bottom + 108,
        }}
      >
        <View style={styles.contentWrapper}>
          {/* Transparent Floating Header matching Explore scale */}
          <View style={styles.headerBar}>
            <View style={styles.titleRow}>
              <TouchableOpacity
                onPress={toggleDrawer}
                activeOpacity={0.75}
                style={styles.iconCircle}
              >
                <View style={styles.iconInnerRing}>
                  <Feather name="settings" size={18} color="#b2ff59" />
                </View>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={styles.titleText}>Settings</Text>
                <Text style={styles.subtitleText}>
                  Preferences &amp; backend configuration
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.panelsStack}>
            {/* Preferences Glass Panel */}
            <View style={styles.glassCard}>
              <Text style={styles.sectionTag}>STUDIO PREFERENCES</Text>

              <View style={[styles.rowItem, styles.rowBorder]}>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>Haptic Feedback</Text>
                  <Text style={styles.rowSubtitle}>
                    Tactile response on canvas &amp; studio actions
                  </Text>
                </View>
                <Switch
                  value={settings.haptics}
                  onValueChange={(val) => void updateSetting('haptics', val)}
                  trackColor={{ false: 'rgba(255,255,255,0.12)', true: '#b2ff59' }}
                  thumbColor="white"
                />
              </View>

              <View style={styles.rowItem}>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>Auto-Save Generations</Text>
                  <Text style={styles.rowSubtitle}>
                    Save completed prompts &amp; outputs to history
                  </Text>
                </View>
                <Switch
                  value={settings.autoSave}
                  onValueChange={(val) => void updateSetting('autoSave', val)}
                  trackColor={{ false: 'rgba(255,255,255,0.12)', true: '#b2ff59' }}
                  thumbColor="white"
                />
              </View>
            </View>

            {/* ComfyUI Backend Status Panel */}
            <View style={styles.glassCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.sectionTag}>COMFYUI INFERENCE BACKEND</Text>
                <TouchableOpacity
                  onPress={() => void checkBackendHealth()}
                  activeOpacity={0.75}
                  style={styles.checkPill}
                >
                  <Feather name="refresh-cw" size={11} color="#b2ff59" />
                  <Text style={styles.checkPillText}>Check</Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.rowItem, styles.rowBorder]}>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>Connection Status</Text>
                  <Text style={styles.endpointText}>{health.url}</Text>
                </View>
                {health.loading ? (
                  <ActivityIndicator size="small" color="#b2ff59" />
                ) : (
                  <View
                    style={[
                      styles.statusBadge,
                      health.connected ? styles.statusConnected : styles.statusOffline,
                    ]}
                  >
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: health.connected ? '#b2ff59' : '#fbbf24' },
                      ]}
                    />
                    <Text
                      style={[
                        styles.statusText,
                        { color: health.connected ? '#b2ff59' : '#fcd34d' },
                      ]}
                    >
                      {health.connected ? 'CONNECTED' : 'OFFLINE'}
                    </Text>
                  </View>
                )}
              </View>

              <Text style={styles.helperText}>
                Supports Krea 2, Flux 2 Klein Edit (dual-reference), and Ideogram 4 spatial prompt workflows.
              </Text>
            </View>

            {/* Storage & History Panel */}
            <View style={styles.glassCard}>
              <Text style={styles.sectionTag}>DATA &amp; HISTORY</Text>

              <View style={styles.rowItem}>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>Local Generation History</Text>
                  <Text style={styles.rowSubtitle}>
                    Remove saved prompts and layout drafts from this device
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => void handleClearHistory()}
                  activeOpacity={0.75}
                  style={styles.clearPill}
                >
                  <Text style={styles.clearPillText}>
                    {clearedBanner ? 'Cleared!' : 'Clear History'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </AestheticBackdrop>
  );
}

const styles = StyleSheet.create({
  contentWrapper: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    marginBottom: 14,
    backgroundColor: 'transparent',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconInnerRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(178, 255, 89, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(178, 255, 89, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: 'bold',
    letterSpacing: -0.3,
  },
  subtitleText: {
    color: 'rgba(216, 252, 218, 0.85)',
    fontSize: 12,
    marginTop: 1,
  },
  panelsStack: {
    gap: 14,
  },
  glassCard: {
    padding: 18,
    borderRadius: 22,
    backgroundColor: 'rgba(8, 15, 9, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    gap: 12,
    boxShadow: '0px 8px 20px rgba(0, 0, 0, 0.38)',
    elevation: 6,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTag: {
    color: '#b2ff59',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    fontFamily: 'monospace',
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    gap: 12,
  },
  rowBorder: {
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  rowTextWrap: {
    flex: 1,
  },
  rowTitle: {
    color: '#ffffff',
    fontSize: 14.5,
    fontWeight: '700',
  },
  rowSubtitle: {
    color: 'rgba(216, 252, 218, 0.78)',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  endpointText: {
    color: 'rgba(216, 252, 218, 0.78)',
    fontSize: 12,
    marginTop: 2,
    fontFamily: 'monospace',
  },
  helperText: {
    color: 'rgba(216, 252, 218, 0.78)',
    fontSize: 12,
    lineHeight: 18,
  },
  checkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(178, 255, 89, 0.35)',
  },
  checkPillText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '600',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusConnected: {
    backgroundColor: 'rgba(178, 255, 89, 0.15)',
    borderColor: 'rgba(178, 255, 89, 0.45)',
  },
  statusOffline: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderColor: 'rgba(251, 191, 36, 0.4)',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  clearPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.4)',
  },
  clearPillText: {
    color: '#fca5a5',
    fontSize: 12,
    fontWeight: '700',
  },
});
