import {
  GLASS_BORDER_WIDTH,
  GLASS_CARD_RADIUS,
  GLASS_LAYOUT,
  GLASS_SHADOWS,
  GLASS_SURFACES,
  getClippedContentRadius,
} from '../lib/glassStyles';

const ANDROID_BLUR_SIGMA_TO_RADIUS = Math.sqrt(3) / 2;

function parseBoxShadows(boxShadow: string) {
  return boxShadow
    .split(/,(?![^()]*\))/)
    .map((layer) => layer.trim())
    .map((layer) => {
      const match = layer.match(/^(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px\s+(\d+(?:\.\d+)?)px\s+/);
      if (!match) {
        throw new Error(`Unexpected boxShadow format: "${layer}"`);
      }
      const offsetX = Number(match[1]);
      const offsetY = Number(match[2]);
      const blur = Number(match[3]);
      const radius = blur * ANDROID_BLUR_SIGMA_TO_RADIUS;
      return {
        horizontalExtent: Math.abs(offsetX) + radius,
        upExtent: Math.max(0, radius - offsetY),
        downExtent: Math.max(0, radius + offsetY),
        radius,
      };
    });
}

describe('glassStyles tokens & Android shadow clearances', () => {
  test('surfaces never stack elevation or overflow:hidden on shadowed views', () => {
    for (const [name, surface] of Object.entries(GLASS_SURFACES)) {
      expect((surface as Record<string, unknown>).elevation).toBeUndefined();
      expect((surface as Record<string, unknown>).overflow).toBeUndefined();
      expect(surface.boxShadow.length).toBeGreaterThan(0);
      expect(name.length).toBeGreaterThan(0);
    }

    for (const shadow of Object.values(GLASS_SHADOWS)) {
      expect((shadow as Record<string, unknown>).elevation).toBeUndefined();
      expect((shadow as Record<string, unknown>).overflow).toBeUndefined();
      expect(shadow.boxShadow.length).toBeGreaterThan(0);
    }
  });

  test('card shadow fits cleanly inside Settings and Explore padding and gaps', () => {
    const [cardShadow] = parseBoxShadows(GLASS_SHADOWS.card.boxShadow);
    expect(cardShadow.horizontalExtent).toBeLessThan(GLASS_LAYOUT.screenPaddingHorizontal);
    expect(cardShadow.upExtent + cardShadow.downExtent).toBeLessThan(GLASS_LAYOUT.cardGap);
    expect(cardShadow.upExtent + cardShadow.downExtent).toBeLessThan(GLASS_LAYOUT.exploreRowGap);
    expect(cardShadow.horizontalExtent * 2).toBeLessThan(GLASS_LAYOUT.exploreColGap);
  });

  test('auth, preview, dock, and tabPill shadows fit within container margins', () => {
    const [authShadow] = parseBoxShadows(GLASS_SHADOWS.auth.boxShadow);
    expect(authShadow.horizontalExtent).toBeLessThan(GLASS_LAYOUT.authPaddingHorizontalCompact);
    expect(authShadow.horizontalExtent).toBeLessThan(GLASS_LAYOUT.authPaddingHorizontalRegular);

    const [previewShadow] = parseBoxShadows(GLASS_SHADOWS.preview.boxShadow);
    expect(previewShadow.horizontalExtent).toBeLessThan(GLASS_LAYOUT.screenPaddingHorizontal);

    const [dockShadow] = parseBoxShadows(GLASS_SHADOWS.dock.boxShadow);
    expect(dockShadow.horizontalExtent).toBeLessThan(GLASS_LAYOUT.dockHorizontalPadding);
    expect(dockShadow.downExtent).toBeLessThan(GLASS_LAYOUT.dockBottomMin);

    for (const layer of parseBoxShadows(GLASS_SHADOWS.tabPill.boxShadow)) {
      expect(layer.horizontalExtent).toBeLessThan(GLASS_LAYOUT.tabBarHorizontalPadding);
      expect(layer.downExtent).toBeLessThan(GLASS_LAYOUT.tabBarBottomMin);
    }
  });

  test('getClippedContentRadius subtracts borderWidth and clamps safely', () => {
    expect(getClippedContentRadius(GLASS_CARD_RADIUS, GLASS_BORDER_WIDTH)).toBe(21);
    expect(getClippedContentRadius(24, 1)).toBe(23);
    expect(getClippedContentRadius(1, 4)).toBe(0);
    expect(getClippedContentRadius(16, -2)).toBe(16);
    expect(getClippedContentRadius(Number.NaN, 1)).toBe(0);
  });
});
