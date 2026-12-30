import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  StyleSheet,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from 'expo-router';
import { AestheticBackdrop } from '../../components/AestheticBackdrop';
import { ExploreCard } from '../../components/ExploreCard';
import { GLASS_LAYOUT } from '../../lib/glassStyles';
import { EXPLORE_ITEMS, ExploreItem } from '../../data/exploreData';
import { triggerLightHaptic } from '../../lib/haptics';

type FeedRow =
  | { type: 'pair'; key: string; items: ExploreItem[] }
  | { type: 'wide'; key: string; item: ExploreItem };

export default function Explore() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [flippedId, setFlippedId] = useState<string | null>(null);

  const rows = useMemo<FeedRow[]>(() => {
    const result: FeedRow[] = [];
    let pendingPair: ExploreItem[] = [];

    for (const item of EXPLORE_ITEMS) {
      if (item.aspectRatio === '16:9') {
        if (pendingPair.length > 0) {
          result.push({
            type: 'pair',
            key: `pair-${pendingPair.map((p) => p.id).join('-')}`,
            items: pendingPair,
          });
          pendingPair = [];
        }
        result.push({ type: 'wide', key: `wide-${item.id}`, item });
      } else {
        pendingPair.push(item);
        if (pendingPair.length === 2) {
          result.push({
            type: 'pair',
            key: `pair-${pendingPair.map((p) => p.id).join('-')}`,
            items: pendingPair,
          });
          pendingPair = [];
        }
      }
    }

    if (pendingPair.length > 0) {
      result.push({
        type: 'pair',
        key: `pair-${pendingPair.map((p) => p.id).join('-')}`,
        items: pendingPair,
      });
    }

    return result;
  }, []);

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
        contentContainerStyle={{
          paddingTop: insets.top + 10,
          paddingHorizontal: GLASS_LAYOUT.screenPaddingHorizontal,
          paddingBottom: insets.bottom + 108,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.contentWrapper}>
          {/* Transparent Floating Header */}
          <View style={styles.headerBar}>
            <View style={styles.titleRow}>
              <TouchableOpacity
                onPress={toggleDrawer}
                activeOpacity={0.75}
                style={styles.iconCircle}
              >
                <View style={styles.iconInnerRing}>
                  <Feather name="compass" size={18} color="#b2ff59" />
                </View>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={styles.titleText}>Explore</Text>
                <Text style={styles.subtitleText}>
                  Discover &amp; remix community creations
                </Text>
              </View>
            </View>
          </View>

          {/* Staggered 2-Column + Full-Width Showcase Grid */}
          <View style={styles.feedGrid}>
            {rows.map((row) => {
              if (row.type === 'wide') {
                return (
                  <View key={row.key} style={styles.wideRow}>
                    <ExploreCard
                      item={row.item}
                      isFlipped={flippedId === row.item.id}
                      onToggleFlip={(next) => setFlippedId(next ? row.item.id : null)}
                    />
                  </View>
                );
              }

              return (
                <View key={row.key} style={styles.pairRow}>
                  <View style={styles.pairColLeft}>
                    <ExploreCard
                      item={row.items[0]}
                      compact
                      isFlipped={flippedId === row.items[0].id}
                      onToggleFlip={(next) => setFlippedId(next ? row.items[0].id : null)}
                    />
                  </View>
                  {row.items[1] ? (
                    <View style={styles.pairColRight}>
                      <ExploreCard
                        item={row.items[1]}
                        compact
                        isFlipped={flippedId === row.items[1].id}
                        onToggleFlip={(next) => setFlippedId(next ? row.items[1].id : null)}
                      />
                    </View>
                  ) : (
                    <View style={styles.pairColRight} />
                  )}
                </View>
              );
            })}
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
    paddingRight: 10,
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
  feedGrid: {
    gap: GLASS_LAYOUT.exploreRowGap,
  },
  wideRow: {
    width: '100%',
  },
  pairRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: GLASS_LAYOUT.exploreColGap,
  },
  pairColLeft: {
    flex: 1,
  },
  pairColRight: {
    flex: 1,
  },
});
