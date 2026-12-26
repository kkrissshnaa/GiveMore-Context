import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  StyleSheet,
  Platform,
  Share,
  ScrollView,
} from 'react-native';
import { Image } from 'expo-image';
import { Feather, Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { ExploreItem } from '../data/exploreData';
import {
  triggerLightHaptic,
  triggerMediumHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from '../lib/haptics';

interface ExploreCardProps {
  item: ExploreItem;
  compact?: boolean;
  isFlipped?: boolean;
  onToggleFlip?: (nextFlipped: boolean) => void;
  onRemixPrompt?: (prompt: string, model: string) => void;
}

export function ExploreCard({
  item,
  compact = false,
  isFlipped: controlledFlipped,
  onToggleFlip,
  onRemixPrompt,
}: ExploreCardProps) {
  const [isLiked, setIsLiked] = useState(false);
  const [uncontrolledFlipped, setUncontrolledFlipped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);

  const isFlipped = controlledFlipped !== undefined ? controlledFlipped : uncontrolledFlipped;

  // 3D Flip Animation Value (0: Front, 1: Back)
  const [flipAnim] = useState(() => new Animated.Value(isFlipped ? 1 : 0));

  // Double Tap Heart Animation Values
  const [heartScale] = useState(() => new Animated.Value(0));
  const [heartOpacity] = useState(() => new Animated.Value(0));

  // Gesture refs for single vs double tap
  const lastTapRef = useRef<number>(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    Animated.spring(flipAnim, {
      toValue: isFlipped ? 1 : 0,
      friction: 8,
      tension: 25,
      useNativeDriver: true,
    }).start();
  }, [isFlipped, flipAnim]);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
    };
  }, []);

  const frontInterpolate = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const backInterpolate = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '360deg'],
  });

  const setFlipState = (toBack: boolean) => {
    triggerSelectionHaptic();
    if (onToggleFlip) {
      onToggleFlip(toBack);
    } else {
      setUncontrolledFlipped(toBack);
    }
  };

  const triggerHeartPop = () => {
    heartScale.setValue(0);
    heartOpacity.setValue(1);
    Animated.parallel([
      Animated.spring(heartScale, {
        toValue: 1.25,
        friction: 4,
        tension: 40,
        useNativeDriver: true,
      }),
      Animated.timing(heartOpacity, {
        toValue: 0,
        duration: 750,
        delay: 350,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleDoubleTapLike = () => {
    if (!isLiked) {
      setIsLiked(true);
    }
    triggerMediumHaptic();
    triggerHeartPop();
  };

  const handleImagePress = () => {
    if (isFlipped) {
      setFlipState(false);
      return;
    }

    const now = Date.now();
    const DOUBLE_TAP_DELAY = 280;

    if (lastTapRef.current && now - lastTapRef.current < DOUBLE_TAP_DELAY) {
      if (tapTimerRef.current) {
        clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
      lastTapRef.current = 0;
      handleDoubleTapLike();
    } else {
      lastTapRef.current = now;
      tapTimerRef.current = setTimeout(() => {
        setFlipState(true);
        tapTimerRef.current = null;
      }, DOUBLE_TAP_DELAY);
    }
  };

  const toggleHeartButton = () => {
    if (isLiked) {
      setIsLiked(false);
      triggerLightHaptic();
    } else {
      setIsLiked(true);
      triggerMediumHaptic();
      triggerHeartPop();
    }
  };

  const handleShare = async () => {
    triggerLightHaptic();
    const shareText = `${item.title} (${item.model})\nPrompt: "${item.prompt}"`;
    try {
      if (Platform.OS === 'web') {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          await navigator.share({
            title: item.title,
            text: shareText,
          });
        } else {
          await Clipboard.setStringAsync(shareText);
        }
      } else {
        await Share.share({
          title: item.title,
          message: shareText,
        });
      }
    } catch {
      await Clipboard.setStringAsync(shareText);
    }
    setShared(true);
    if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
    shareTimerRef.current = setTimeout(() => {
      setShared(false);
    }, 2000);
  };

  const handleCopyPrompt = async () => {
    await Clipboard.setStringAsync(item.prompt);
    triggerSuccessHaptic();
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  const handleRemix = () => {
    triggerMediumHaptic();
    if (onRemixPrompt) {
      onRemixPrompt(item.prompt, item.model);
    } else {
      router.push({
        pathname: '/',
        params: { prompt: item.prompt, model: item.model },
      });
    }
  };

  const isLandscape = item.aspectRatio === '16:9';
  const imageAspectRatio = isLandscape ? 16 / 9 : 1;

  return (
    <View style={styles.cardContainer}>
      {/* 3D Flip Image Area */}
      <View style={[styles.mediaStage, { aspectRatio: imageAspectRatio }]}>
        {/* FRONT FACE (IMAGE) */}
        <Animated.View
          style={[
            styles.cardFace,
            {
              pointerEvents: isFlipped ? 'none' : 'auto',
              zIndex: isFlipped ? 1 : 2,
              transform: [{ perspective: 1200 }, { rotateY: frontInterpolate }],
              backfaceVisibility: 'hidden',
            },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={handleImagePress}
            style={styles.imageTouchable}
          >
            <Image
              source={item.image}
              style={styles.cardImage}
              contentFit="cover"
              transition={200}
            />

            {/* Model Pill Badge Top Left */}
            <View style={styles.topBadge}>
              <Feather name="zap" size={11} color="#b2ff59" />
              <Text style={styles.topBadgeTextModel} numberOfLines={1}>
                {item.model}
              </Text>
            </View>

            {/* Heart Pop Overlay */}
            <Animated.View
              style={[
                styles.heartOverlay,
                {
                  pointerEvents: 'none',
                  transform: [{ scale: heartScale }],
                  opacity: heartOpacity,
                },
              ]}
            >
              <Ionicons name="heart" size={compact ? 54 : 72} color="#f43f5e" />
            </Animated.View>
          </TouchableOpacity>
        </Animated.View>

        {/* BACK FACE (SCROLLABLE PROMPT DETAILS) */}
        <Animated.View
          style={[
            styles.cardFace,
            {
              pointerEvents: isFlipped ? 'auto' : 'none',
              zIndex: isFlipped ? 2 : 1,
              transform: [{ perspective: 1200 }, { rotateY: backInterpolate }],
              backfaceVisibility: 'hidden',
            },
          ]}
        >
          <View style={[styles.backContent, compact && styles.backContentCompact]}>
            {/* Back Header */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setFlipState(false)}
              style={styles.backHeader}
            >
              <View style={styles.backHeaderTitle}>
                <Feather name="terminal" size={compact ? 12 : 14} color="#b2ff59" />
                <Text style={[styles.backHeaderText, compact && { fontSize: 10 }]}>
                  PROMPT
                </Text>
              </View>
              <View style={styles.closeButton}>
                <Feather name="x" size={13} color="#ffffff" />
              </View>
            </TouchableOpacity>

            {/* Scrollable Prompt Box */}
            <View style={[styles.promptBox, compact && styles.promptBoxCompact]}>
              <ScrollView
                style={styles.promptScroll}
                contentContainerStyle={styles.promptScrollContent}
                showsVerticalScrollIndicator={true}
                nestedScrollEnabled={true}
              >
                <Text style={[styles.promptText, compact && styles.promptTextCompact]}>
                  &ldquo;{item.prompt}&rdquo;
                </Text>
              </ScrollView>
            </View>

            {/* Action Buttons */}
            <View style={styles.backActions}>
              <TouchableOpacity
                onPress={() => void handleCopyPrompt()}
                style={[styles.copyButton, copied && styles.copyButtonActive]}
              >
                <Feather
                  name={copied ? 'check' : 'copy'}
                  size={12}
                  color={copied ? '#b2ff59' : '#ffffff'}
                />
                <Text
                  style={[
                    styles.copyText,
                    compact && { fontSize: 11 },
                    copied && { color: '#b2ff59' },
                  ]}
                >
                  {copied ? 'Copied' : 'Copy'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={handleRemix} style={styles.remixButton}>
                <Feather name="zap" size={12} color="#0b1405" />
                <Text style={[styles.remixText, compact && { fontSize: 11 }]}>
                  {compact ? 'Remix' : 'Use Prompt'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>

      {/* Extended Bottom Bar for Like & Share (without like count) */}
      <View style={[styles.extendedBar, compact && styles.extendedBarCompact]}>
        <TouchableOpacity
          onPress={toggleHeartButton}
          activeOpacity={0.75}
          style={[
            styles.barActionPill,
            compact && styles.barActionPillCompact,
            isLiked && styles.barActionPillLiked,
          ]}
        >
          <Ionicons
            name={isLiked ? 'heart' : 'heart-outline'}
            size={compact ? 14 : 15}
            color={isLiked ? '#f43f5e' : '#e5e7eb'}
          />
          <Text
            style={[
              styles.barActionText,
              { color: isLiked ? '#f43f5e' : '#e5e7eb' },
            ]}
          >
            {isLiked ? 'Liked' : 'Like'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => void handleShare()}
          activeOpacity={0.75}
          style={[
            styles.barActionPill,
            compact && styles.barActionPillCompact,
            shared && styles.barActionPillShared,
          ]}
        >
          <Feather
            name={shared ? 'check' : 'share-2'}
            size={compact ? 13 : 14}
            color={shared ? '#b2ff59' : '#e5e7eb'}
          />
          <Text
            style={[
              styles.barActionText,
              { color: shared ? '#b2ff59' : '#e5e7eb' },
            ]}
          >
            {shared ? 'Shared!' : 'Share'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    borderRadius: 22,
    backgroundColor: 'rgba(8, 15, 9, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
    boxShadow: '0px 8px 20px rgba(0, 0, 0, 0.38)',
    elevation: 6,
  },
  mediaStage: {
    position: 'relative',
    width: '100%',
  },
  cardFace: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  imageTouchable: {
    flex: 1,
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  topBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(10, 16, 11, 0.76)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    maxWidth: '85%',
  },
  topBadgeTextModel: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
  },
  heartOverlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginTop: -27,
    marginLeft: -27,
    zIndex: 10,
  },
  backContent: {
    flex: 1,
    padding: 14,
    backgroundColor: 'rgba(7, 15, 8, 0.96)',
    justifyContent: 'space-between',
  },
  backContentCompact: {
    padding: 10,
  },
  backHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    paddingBottom: 6,
  },
  backHeaderTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  backHeaderText: {
    color: '#b2ff59',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'monospace',
  },
  closeButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptBox: {
    marginVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    flex: 1,
    overflow: 'hidden',
  },
  promptBoxCompact: {
    marginVertical: 6,
  },
  promptScroll: {
    flex: 1,
  },
  promptScrollContent: {
    padding: 10,
    flexGrow: 1,
    justifyContent: 'center',
  },
  promptText: {
    color: '#ffffff',
    fontSize: 12.5,
    lineHeight: 18,
  },
  promptTextCompact: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  backActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  copyButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  copyButtonActive: {
    backgroundColor: 'rgba(178, 255, 89, 0.2)',
    borderColor: '#b2ff59',
  },
  copyText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  remixButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: '#b2ff59',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  remixText: {
    color: '#0b1405',
    fontSize: 12,
    fontWeight: 'bold',
  },
  extendedBar: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(10, 18, 11, 0.78)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    gap: 8,
  },
  extendedBarCompact: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 6,
  },
  barActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  barActionPillCompact: {
    flex: 1,
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  barActionPillLiked: {
    backgroundColor: 'rgba(244, 63, 94, 0.16)',
    borderColor: 'rgba(244, 63, 94, 0.4)',
  },
  barActionPillShared: {
    backgroundColor: 'rgba(178, 255, 89, 0.16)',
    borderColor: 'rgba(178, 255, 89, 0.4)',
  },
  barActionText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
});
