import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AestheticBackdrop } from './AestheticBackdrop';

interface AppSplashOverlayProps {
  onFinish: () => void;
}

/**
 * Full-screen startup splash overlay presenting the GiveMore CONTEXT logo
 * image (with its dark textured background) over the Studio mesh backdrop.
 */
export function AppSplashOverlay({ onFinish }: AppSplashOverlayProps) {
  const { width } = useWindowDimensions();
  const [fadingOut, setFadingOut] = useState(false);

  const overlayOpacity = useSharedValue(1);
  const logoOpacity = useSharedValue(0.85);
  const logoScale = useSharedValue(0.92);

  useEffect(() => {
    logoOpacity.value = withTiming(1, {
      duration: 340,
      easing: Easing.out(Easing.cubic),
    });
    logoScale.value = withTiming(1, {
      duration: 440,
      easing: Easing.out(Easing.cubic),
    });

    const fadeTimer = setTimeout(() => {
      setFadingOut(true);
      overlayOpacity.value = withTiming(0, {
        duration: 360,
        easing: Easing.inOut(Easing.ease),
      });
    }, 1100);

    const finishTimer = setTimeout(() => {
      onFinish();
    }, 1480);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(finishTimer);
    };
  }, [logoOpacity, logoScale, onFinish, overlayOpacity]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const logoSize = Math.min(Math.max(Math.round(width * 0.44), 156), 204);
  const radius = Math.round(logoSize * 0.24);

  return (
    <Animated.View
      pointerEvents={fadingOut ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, styles.container, overlayStyle]}
    >
      <AestheticBackdrop fullWindowAlign={false} style={styles.backdrop}>
        <View style={[styles.glowAura, { width: logoSize + 48, height: logoSize + 48, borderRadius: (logoSize + 48) / 2 }]} />
        <Animated.View
          style={[
            styles.logoFrame,
            {
              width: logoSize,
              height: logoSize,
              borderRadius: radius,
            },
            logoStyle,
          ]}
        >
          <Image
            source={require('../../assets/images/icon.png')}
            style={{ width: logoSize, height: logoSize }}
            contentFit="cover"
            transition={0}
            accessibilityLabel="GiveMore Context Logo"
          />
        </Animated.View>
      </AestheticBackdrop>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    zIndex: 9999,
    elevation: 9999,
  },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  glowAura: {
    position: 'absolute',
    backgroundColor: 'rgba(178, 255, 89, 0.1)',
  },
  logoFrame: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(178, 255, 89, 0.32)',
    backgroundColor: '#142215',
    boxShadow: '0px 18px 46px rgba(0, 0, 0, 0.65)',
    elevation: 14,
  },
});
