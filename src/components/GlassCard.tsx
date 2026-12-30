import type { ReactNode } from 'react';
import {
  StyleSheet,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import {
  GLASS_SURFACES,
  getClippedContentRadius,
  type GlassSurfaceVariant,
} from '../lib/glassStyles';

export interface GlassCardProps extends ViewProps {
  /** Visual surface preset (`card` for Settings/Explore, `auth` for AuthFormView). */
  variant?: Extract<GlassSurfaceVariant, 'card' | 'auth'>;
  /**
   * Separates `overflow: 'hidden'` onto an inner wrapper so child media is clipped
   * to the card border without clipping the outer `boxShadow` on iOS/Web/Android.
   */
  clipContent?: boolean;
  /** Optional style applied to the inner clipping wrapper when `clipContent` is true. */
  contentStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/**
 * Shared translucent glass card surface with cross-platform `boxShadow`
 * (no Android `elevation` bleed) and optional inner content clipping.
 */
export function GlassCard({
  variant = 'card',
  clipContent = false,
  style,
  contentStyle,
  children,
  ...rest
}: GlassCardProps) {
  const baseStyle = GLASS_SURFACES[variant];

  if (!clipContent) {
    return (
      <View {...rest} style={[baseStyle, style]}>
        {children}
      </View>
    );
  }

  const combinedStyle: StyleProp<ViewStyle> = [baseStyle, style];
  const flattened = StyleSheet.flatten(combinedStyle);
  const outerRadius =
    typeof flattened?.borderRadius === 'number'
      ? flattened.borderRadius
      : baseStyle.borderRadius;
  const borderWidth =
    typeof flattened?.borderWidth === 'number'
      ? flattened.borderWidth
      : baseStyle.borderWidth;
  const innerRadius = getClippedContentRadius(outerRadius, borderWidth);

  return (
    <View {...rest} style={[baseStyle, style]}>
      <View style={[{ borderRadius: innerRadius, overflow: 'hidden' }, contentStyle]}>
        {children}
      </View>
    </View>
  );
}
