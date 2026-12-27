import { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';

interface AppSplashOverlayProps {
  onFinish: () => void;
}

/**
 * Static startup loading and splash overlay rendering the app icon cleanly
 * without animations or background glow effects.
 */
export function AppSplashOverlay({ onFinish }: AppSplashOverlayProps) {
  const { width } = useWindowDimensions();

  useEffect(() => {
    const finishTimer = setTimeout(() => {
      onFinish();
    }, 800);

    return () => {
      clearTimeout(finishTimer);
    };
  }, [onFinish]);

  const logoSize = Math.min(Math.max(Math.round(width * 0.48), 168), 220);

  return (
    <View style={[StyleSheet.absoluteFill, styles.container]}>
      <Image
        source={require('../../assets/images/icon.png')}
        style={{ width: logoSize, height: logoSize }}
        contentFit="contain"
        transition={0}
        accessibilityLabel="GiveMore Context Logo"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    zIndex: 9999,
    elevation: 9999,
    backgroundColor: '#142215',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
});
