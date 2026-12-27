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
 * Full-screen branded launch overlay combining the Studio generation mesh
 * backdrop (NeatGreenGradient + film grain) with the GiveMore CONTEXT logo.
 */
export function AppSplashOverlay({ onFinish }: AppSplashOverlayProps) {
  const { width } = useWindowDimensions();
  const [fadingOut, setFadingOut] = useState(false);

  const overlayOpacity = useSharedValue(1);
  const logoOpacity = useSharedValue(0.82);
  const logoScale = useSharedValue(0.94);

  useEffect(() => {
    logoOpacity.value = withTiming(1, {
      duration: 340,
      easing: Easing.out(Easing.cubic),
    });
    logoScale.value = withTiming(1, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });

    const fadeTimer = setTimeout(() => {
      setFadingOut(true);
      overlayOpacity.value = withTiming(0, {
        duration: 340,
        easing: Easing.inOut(Easing.ease),
      });
    }, 900);

    const finishTimer = setTimeout(() => {
      onFinish();
    }, 1260);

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

  const logoWidth = Math.min(Math.max(width * 0.62, 180), 260);
  const logoHeight = Math.round(logoWidth * (668 / 1656));

  return (
    <Animated.View
      pointerEvents={fadingOut ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, styles.container, overlayStyle]}
    >
      <AestheticBackdrop fullWindowAlign={false} style={styles.backdrop}>
        <View style={styles.glowAura} />
        <Animated.View style={logoStyle}>
          <Image
            source={require('../../assets/images/logo-wordmark.png')}
            style={{ width: logoWidth, height: logoHeight }}
            contentFit="contain"
            transition={0}
            accessibilityLabel="GiveMore Context"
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
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(178, 255, 89, 0.08)',
  },
});
