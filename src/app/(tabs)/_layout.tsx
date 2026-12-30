import { Tabs, router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { View, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GLASS_LAYOUT, GLASS_SHADOWS, GLASS_SURFACES } from '../../lib/glassStyles';
import { triggerMediumHaptic, triggerSelectionHaptic } from '../../lib/haptics';

interface FloatingTabBarProps {
  state: {
    index: number;
    routes: { key: string; name: string }[];
  };
  navigation: {
    navigate: (name: string) => void;
  };
}

const WEB_BUTTON_RESET =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0, cursor: 'pointer' } as any)
    : null;

function FloatingTabBar({ state, navigation }: FloatingTabBarProps) {
  const insets = useSafeAreaInsets();
  const activeRouteName = state.routes[state.index]?.name;

  return (
    <View
      style={[
        styles.wrapper,
        {
          pointerEvents: 'box-none',
          bottom: Math.max(insets.bottom, GLASS_LAYOUT.tabBarBottomMin),
        },
      ]}
    >
      <View style={styles.pillContainer}>
        {/* Explore Tab */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            triggerSelectionHaptic();
            navigation.navigate('explore');
          }}
          style={[
            styles.sideButton,
            activeRouteName === 'explore' ? styles.sideButtonActive : styles.sideButtonInactive,
            WEB_BUTTON_RESET,
          ]}
        >
          <View
            style={[
              styles.sideButtonInner,
              activeRouteName === 'explore' && styles.sideButtonInnerActive,
            ]}
          >
            <Feather
              name="compass"
              size={19}
              color={activeRouteName === 'explore' ? '#0b1405' : '#bababa'}
            />
          </View>
        </TouchableOpacity>

        {/* Center Studio / Generate Action */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            triggerMediumHaptic();
            router.push('/');
          }}
          style={[styles.centerButton, WEB_BUTTON_RESET]}
        >
          <Feather name="zap" size={26} color="#0b1405" />
        </TouchableOpacity>

        {/* Settings Tab */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            triggerSelectionHaptic();
            navigation.navigate('settings');
          }}
          style={[
            styles.sideButton,
            activeRouteName === 'settings' ? styles.sideButtonActive : styles.sideButtonInactive,
            WEB_BUTTON_RESET,
          ]}
        >
          <View
            style={[
              styles.sideButtonInner,
              activeRouteName === 'settings' && styles.sideButtonInnerActive,
            ]}
          >
            <Feather
              name="user"
              size={19}
              color={activeRouteName === 'settings' ? '#0b1405' : '#bababa'}
            />
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explore',
        }}
      />
      <Tabs.Screen
        name="generation"
        options={{
          title: 'Generate',
          href: '/',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
    paddingHorizontal: GLASS_LAYOUT.tabBarHorizontalPadding,
  },
  pillContainer: {
    ...GLASS_SURFACES.tabPill,
    width: '100%',
    maxWidth: 320,
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(24px)' } as any) : null),
  },
  sideButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  sideButtonActive: {
    backgroundColor: 'rgba(178, 255, 89, 0.22)',
    borderColor: '#b2ff59',
    ...GLASS_SHADOWS.limeGlowSm,
  },
  sideButtonInactive: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  sideButtonInner: {
    width: 32,
    height: 32,
    borderRadius: 16,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideButtonInnerActive: {
    backgroundColor: '#b2ff59',
  },
  centerButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#b2ff59',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.40)',
    alignItems: 'center',
    justifyContent: 'center',
    ...GLASS_SHADOWS.limeGlowMd,
  },
});
