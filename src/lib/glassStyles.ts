import type { ViewStyle } from 'react-native';

export const GLASS_CARD_RADIUS = 22;
export const GLASS_BORDER_WIDTH = 1;

/**
 * Minimum outer padding and inter-card spacing so Android OutsetBoxShadowDrawable
 * blur kernels fade to zero before reaching ScrollView/backdrop clip bounds or
 * neighboring translucent cards.
 */
export const GLASS_LAYOUT = {
  screenPaddingHorizontal: 16,
  cardGap: 16,
  exploreRowGap: 16,
  exploreColGap: 14,
  authPaddingHorizontalCompact: 16,
  authPaddingHorizontalRegular: 20,
  tabBarBottomMin: 16,
  tabBarHorizontalPadding: 20,
  dockHorizontalPadding: 16,
  dockBottomMin: 16,
} as const;

export interface GlassShadowStyle {
  boxShadow: string;
}

export interface GlassSurfaceStyle {
  borderRadius: number;
  backgroundColor: string;
  borderWidth: number;
  borderColor: string;
  boxShadow: string;
  padding?: number;
}

/**
 * Cross-platform (Android RN 0.86+ Fabric, iOS, Web) boxShadow tokens.
 * Android `elevation` is intentionally omitted because hardware RenderNode
 * shadows do not mask out translucent `rgba(...)` interiors and stack harshly
 * on top of OutsetBoxShadowDrawable.
 */
export const GLASS_SHADOWS = {
  card: {
    boxShadow: '0px 3px 8px rgba(0, 0, 0, 0.18)',
  },
  auth: {
    boxShadow: '0px 4px 12px rgba(0, 0, 0, 0.26)',
  },
  preview: {
    boxShadow: '0px 4px 12px rgba(0, 0, 0, 0.22)',
  },
  recap: {
    boxShadow: '0px 3px 10px rgba(0, 0, 0, 0.20)',
  },
  dock: {
    boxShadow: '0px 4px 12px rgba(0, 0, 0, 0.32)',
  },
  tabPill: {
    boxShadow: '0px 4px 12px rgba(0, 0, 0, 0.40), 0px 0px 14px rgba(178, 255, 89, 0.14)',
  },
  limeGlowSm: {
    boxShadow: '0px 0px 12px rgba(178, 255, 89, 0.40)',
  },
  limeGlowButton: {
    boxShadow: '0px 0px 16px rgba(178, 255, 89, 0.50)',
  },
  limeGlowMd: {
    boxShadow: '0px 0px 18px rgba(178, 255, 89, 0.55)',
  },
} as const satisfies Record<string, GlassShadowStyle & ViewStyle>;

export type GlassSurfaceVariant = 'card' | 'auth' | 'tabPill';

export const GLASS_SURFACES: Record<GlassSurfaceVariant, GlassSurfaceStyle> = {
  card: {
    borderRadius: GLASS_CARD_RADIUS,
    backgroundColor: 'rgba(8, 15, 9, 0.72)',
    borderWidth: GLASS_BORDER_WIDTH,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    ...GLASS_SHADOWS.card,
  },
  auth: {
    padding: 24,
    borderRadius: 28,
    backgroundColor: 'rgba(8, 15, 9, 0.86)',
    borderWidth: GLASS_BORDER_WIDTH,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    ...GLASS_SHADOWS.auth,
  },
  tabPill: {
    borderRadius: 999,
    backgroundColor: 'rgba(9, 18, 9, 0.90)',
    borderWidth: GLASS_BORDER_WIDTH,
    borderColor: 'rgba(178, 255, 89, 0.35)',
    ...GLASS_SHADOWS.tabPill,
  },
};

/**
 * Computes the inner clipping radius so child content with `overflow: 'hidden'`
 * fits cleanly inside an outer bordered GlassCard without clipping `boxShadow`.
 */
export function getClippedContentRadius(
  outerRadius: number,
  borderWidth: number = GLASS_BORDER_WIDTH
): number {
  if (!Number.isFinite(outerRadius)) return 0;
  const safeBorder = Number.isFinite(borderWidth) && borderWidth > 0 ? borderWidth : 0;
  return Math.max(0, outerRadius - safeBorder);
}
