import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Keyboard,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ScrollView,
  Switch,
  useWindowDimensions,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { useNavigation, useLocalSearchParams, router } from 'expo-router';
import { ReferenceCanvasModal, CanvasRegion } from '../components/ReferenceCanvasModal';
import { AestheticBackdrop } from '../components/AestheticBackdrop';
import { GLASS_LAYOUT, GLASS_SHADOWS } from '../lib/glassStyles';
import { saveChat, ChatItem } from '../lib/chatService';
import { chatEvents } from '../lib/chatEvents';
import { getSettings, subscribeSettings } from '../lib/settingsService';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import {
  setHapticsEnabledCache,
  triggerLightHaptic,
  triggerMediumHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '../lib/haptics';

function getPreviewMaxWidth(ratio: string, windowWidth: number): number {
  const availableWidth = Math.max(240, Math.min(windowWidth - 32, 648));
  switch (ratio) {
    case '9:16':
      return Math.min(availableWidth, 320);
    case '4:5':
      return Math.min(availableWidth, 420);
    case '16:9':
      return Math.min(availableWidth, 648);
    case '1:1':
    default:
      return Math.min(availableWidth, 500);
  }
}

const getAspectRatioStyle = (ratio: string) => {
  switch (ratio) {
    case '16:9':
      return { aspectRatio: 16 / 9 };
    case '4:5':
      return { aspectRatio: 4 / 5 };
    case '9:16':
      return { aspectRatio: 9 / 16 };
    case '1:1':
    default:
      return { aspectRatio: 1 };
  }
};

function mapExploreModelToStudio(rawModel?: string): string | null {
  if (!rawModel) return null;
  const lower = rawModel.toLowerCase();
  if (lower.includes('flux')) return 'flux-edit';
  if (lower.includes('ideogram')) return 'ideogram4';
  if (lower.includes('krea')) return 'krea2';
  return null;
}

async function blobUriToDataUrl(uri: string): Promise<string> {
  if (Platform.OS !== 'web' || !uri.startsWith('blob:')) return uri;
  const response = await fetch(uri);
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : uri);
    reader.onerror = () => reject(new Error('Failed to read selected image'));
    reader.readAsDataURL(blob);
  });
}

function PreviewGlassFrame({
  aspectRatio,
  previewWidth,
  contentClassName,
  children,
}: {
  aspectRatio: string;
  previewWidth: number;
  contentClassName: string;
  children: ReactNode;
}) {
  return (
    <View
      className="self-center mt-2 rounded-[24px] bg-white/10 border border-white/20 backdrop-blur-xl"
      style={[{ width: previewWidth }, getAspectRatioStyle(aspectRatio), GLASS_SHADOWS.preview]}
    >
      <View className={`flex-1 rounded-[23px] overflow-hidden relative ${contentClassName}`}>
        {children}
      </View>
    </View>
  );
}

function ImageSkeleton({ aspectRatio, previewWidth }: { aspectRatio: string; previewWidth: number }) {
  const [pulseAnim] = useState(() => new Animated.Value(0.35));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.85,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.35,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [pulseAnim]);

  return (
    <PreviewGlassFrame
      aspectRatio={aspectRatio}
      previewWidth={previewWidth}
      contentClassName="p-4 justify-between"
    >
      {/* Top skeleton bar */}
      <View className="flex-row items-center justify-between z-10">
        <Animated.View className="h-6 w-28 rounded-full bg-white/20" style={{ opacity: pulseAnim }} />
        <Animated.View
          className="h-6 px-3 rounded-full bg-[#b2ff59]/20 border border-[#b2ff59]/50 items-center justify-center"
          style={{ opacity: pulseAnim }}
        >
          <Text className="text-[10px] font-bold text-[#b2ff59] tracking-widest font-display">GENERATING</Text>
        </Animated.View>
      </View>

      {/* Center glowing skeleton placeholder */}
      <View className="items-center justify-center my-auto z-10">
        <Animated.View
          className="w-16 h-16 rounded-full bg-[#b2ff59]/20 border border-[#b2ff59]/60 items-center justify-center mb-3 shadow-[0_0_35px_rgba(178,255,89,0.4)]"
          style={{
            opacity: pulseAnim,
            transform: [
              {
                scale: pulseAnim.interpolate({
                  inputRange: [0.35, 0.85],
                  outputRange: [0.95, 1.05],
                }),
              },
            ],
          }}
        >
          <ActivityIndicator size="small" color="#b2ff59" />
        </Animated.View>
        <Animated.Text
          className="text-white text-xs font-bold tracking-wider uppercase text-center font-display"
          style={{ opacity: pulseAnim }}
        >
          Synthesizing Image...
        </Animated.Text>
        <Animated.Text className="text-[#8a8385] text-[11px] text-center mt-1 font-mono" style={{ opacity: pulseAnim }}>
          Aspect Ratio {aspectRatio}
        </Animated.Text>
      </View>

      {/* Bottom skeleton lines */}
      <View className="gap-2 z-10">
        <Animated.View className="h-3 w-3/4 rounded-full bg-white/15" style={{ opacity: pulseAnim }} />
        <Animated.View className="h-3 w-1/2 rounded-full bg-white/10" style={{ opacity: pulseAnim }} />
      </View>

      {/* Background pulsing layer */}
      <Animated.View className="absolute inset-0 bg-[#b2ff59]/5" style={{ opacity: pulseAnim }} />
    </PreviewGlassFrame>
  );
}

export default function Index() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const params = useLocalSearchParams<{ prompt?: string; model?: string }>();

  const [prompt, setPrompt] = useState('');
  const [activePrompt, setActivePrompt] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [referenceImages, setReferenceImages] = useState<string[]>([]);
  const [model, setModel] = useState('krea2');
  const [quality, setQuality] = useState('Balanced');
  const [expanded, setExpanded] = useState(false);
  const [canvasEnabled, setCanvasEnabled] = useState(false);
  const [canvasModalVisible, setCanvasModalVisible] = useState(false);
  const [canvasRegions, setCanvasRegions] = useState<CanvasRegion[]>([]);
  const [copied, setCopied] = useState(false);
  const [autoSave, setAutoSave] = useState(true);
  const [containerHeight, setContainerHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [currentChatId, setCurrentChatId] = useState<string>(
    () => `chat_${Date.now()}_${Math.floor(Math.random() * 1000)}`
  );
  const [createdAt, setCreatedAt] = useState<string>(() => new Date().toISOString());

  const [keyboardHeightAnim] = useState(() => new Animated.Value(0));
  const abortControllerRef = useRef<AbortController | null>(null);
  const [prevParamSignature, setPrevParamSignature] = useState<string>('');

  const previewWidth = getPreviewMaxWidth(aspectRatio, windowWidth);

  // Sync incoming "Use Prompt" remix params from Explore screen without effect cascading
  const incomingPrompt = typeof params.prompt === 'string' ? params.prompt : '';
  const incomingModel = typeof params.model === 'string' ? params.model : '';
  const paramSignature = incomingPrompt || incomingModel ? `${incomingPrompt}::${incomingModel}` : '';
  if (paramSignature && prevParamSignature !== paramSignature) {
    setPrevParamSignature(paramSignature);
    if (incomingPrompt) {
      setPrompt(incomingPrompt);
      setErrorText(null);
    }
    const mapped = mapExploreModelToStudio(incomingModel);
    if (mapped) {
      setModel(mapped);
    }
  }

  // Sync user preferences (autoSave, haptics & defaultModel)
  useEffect(() => {
    let mounted = true;
    void getSettings().then((s) => {
      if (!mounted) return;
      setAutoSave(s.autoSave);
      setHapticsEnabledCache(s.haptics);
      setModel((prev) => prev || s.defaultModel);
    });
    const unsub = subscribeSettings((s) => {
      setAutoSave(s.autoSave);
      setHapticsEnabledCache(s.haptics);
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const abortActiveGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setLoading(false);
  }, []);

  const persistChatSnapshot = useCallback(
    async (overrides?: Partial<ChatItem>) => {
      if (!autoSave) return;
      const nextPrompt = overrides?.prompt ?? prompt;
      const nextActivePrompt = overrides?.activePrompt ?? activePrompt;
      const nextImageUrl = overrides?.imageUrl ?? imageUrl;
      const nextRefs = overrides?.referenceImages ?? referenceImages;
      const nextRegions = overrides?.canvasRegions ?? canvasRegions;

      const hasData = Boolean(
        (nextPrompt && nextPrompt.trim().length > 0) ||
          nextActivePrompt !== null ||
          nextImageUrl !== null ||
          nextRefs.length > 0 ||
          nextRegions.length > 0
      );
      if (!hasData) return;

      const chatToSave: ChatItem = {
        id: overrides?.id ?? currentChatId,
        title:
          (nextActivePrompt || nextPrompt || 'New generation').trim().slice(0, 45) ||
          'Untitled Generation',
        prompt: nextPrompt,
        activePrompt: nextActivePrompt,
        imageUrl: nextImageUrl,
        model: overrides?.model ?? model,
        aspectRatio: overrides?.aspectRatio ?? aspectRatio,
        quality: overrides?.quality ?? quality,
        referenceImages: nextRefs,
        canvasRegions: nextRegions,
        createdAt: overrides?.createdAt ?? createdAt,
      };
      await saveChat(chatToSave);
      chatEvents.emitChatSaved();
    },
    [
      autoSave,
      prompt,
      activePrompt,
      imageUrl,
      referenceImages,
      canvasRegions,
      currentChatId,
      model,
      aspectRatio,
      quality,
      createdAt,
    ]
  );

  const handleCreateNewChat = useCallback(async () => {
    abortActiveGeneration();
    await persistChatSnapshot();
    const newId = `chat_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    setCurrentChatId(newId);
    setCreatedAt(new Date().toISOString());
    setPrompt('');
    setActivePrompt(null);
    setImageUrl(null);
    setErrorText(null);
    setReferenceImages([]);
    setCanvasRegions([]);
    setCanvasEnabled(false);
    setExpanded(false);
  }, [abortActiveGeneration, persistChatSnapshot]);

  const handleLoadChat = useCallback(
    async (chatItem: ChatItem) => {
      abortActiveGeneration();
      await persistChatSnapshot();
      setCurrentChatId(chatItem.id);
      setCreatedAt(chatItem.createdAt || new Date().toISOString());
      setPrompt(chatItem.prompt || '');
      setActivePrompt(chatItem.activePrompt || null);
      setImageUrl(chatItem.imageUrl || null);
      setModel(chatItem.model || 'krea2');
      setAspectRatio(chatItem.aspectRatio || '1:1');
      setQuality(chatItem.quality || 'Balanced');
      setReferenceImages(chatItem.referenceImages || []);
      setCanvasRegions(chatItem.canvasRegions || []);
      setCanvasEnabled((chatItem.canvasRegions || []).length > 0);
      setErrorText(null);
      setExpanded(false);
    },
    [abortActiveGeneration, persistChatSnapshot]
  );

  useEffect(() => {
    const unsub = chatEvents.subscribe((event) => {
      if (event.type === 'NEW_CHAT') {
        void handleCreateNewChat();
      } else if (event.type === 'LOAD_CHAT') {
        void handleLoadChat(event.chat);
      }
    });
    return () => unsub();
  }, [handleCreateNewChat, handleLoadChat]);

  const stopGeneration = () => {
    triggerWarningHaptic();
    abortActiveGeneration();
    setErrorText('Generation cancelled');
  };

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setExpanded(false);
      Animated.timing(keyboardHeightAnim, {
        toValue: e.endCoordinates.height,
        duration: Platform.OS === 'ios' ? e.duration || 250 : 150,
        useNativeDriver: false,
      }).start();
    });

    const hideSub = Keyboard.addListener(hideEvent, (e) => {
      Animated.timing(keyboardHeightAnim, {
        toValue: 0,
        duration: Platform.OS === 'ios' ? e.duration || 250 : 150,
        useNativeDriver: false,
      }).start();
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [keyboardHeightAnim]);

  const copyPrompt = async (textToCopy: string | null) => {
    if (!textToCopy) return;
    await Clipboard.setStringAsync(textToCopy);
    triggerSuccessHaptic();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const aspectRatios = ['1:1', '4:5', '16:9', '9:16'];
  const models = [
    { name: 'krea2', short: 'Kr', dotBg: '#b2ff59' },
    { name: 'flux-edit', short: 'Fl', dotBg: '#b2ff59' },
    { name: 'ideogram4', short: 'Id', dotBg: '#b2ff59' },
  ];
  const qualities = [
    { name: 'Fast', icon: 'zap' as const },
    { name: 'Balanced', icon: 'sliders' as const },
    { name: 'Max', icon: 'award' as const },
  ];
  const suggestions = ['Studio product shot', '9:16 kinetic intro', 'Lifestyle scene'];

  const pickImage = async () => {
    if (referenceImages.length >= 2) return;
    triggerLightHaptic();

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      allowsMultipleSelection: true,
      quality: 0.8,
      base64: true,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const remaining = 2 - referenceImages.length;
      const pickedAssets = result.assets.slice(0, remaining);
      const newUris = await Promise.all(
        pickedAssets.map(async (asset) => {
          if (asset.base64) {
            const mimeType = asset.mimeType || 'image/jpeg';
            return `data:${mimeType};base64,${asset.base64}`;
          }
          if (asset.uri.startsWith('blob:')) {
            return blobUriToDataUrl(asset.uri);
          }
          return asset.uri;
        })
      );
      setReferenceImages((prev) => [...prev, ...newUris].slice(0, 2));
    }
  };

  const removeImage = (indexToRemove: number) => {
    triggerLightHaptic();
    setReferenceImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const canGenerate =
    prompt.trim().length > 0 ||
    canvasRegions.some((r) => r.prompt.trim().length > 0);

  const generateImage = async (overridePrompt?: string) => {
    const rawPrompt = typeof overridePrompt === 'string' ? overridePrompt : prompt;
    const currentPrompt = rawPrompt.trim();
    const hasRegions = canvasRegions.some((r) => r.prompt.trim().length > 0);
    if (!currentPrompt && !hasRegions) return;

    if (isSupabaseConfigured) {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session) {
        triggerWarningHaptic();
        Keyboard.dismiss();
        router.push({
          pathname: '/(auth)/signin',
          params: { reason: 'auth_required' },
        });
        return;
      }
    }

    const displayPrompt =
      currentPrompt ||
      canvasRegions
        .map((r) => r.prompt.trim())
        .filter(Boolean)
        .join(' · ');

    setActivePrompt(displayPrompt);
    setPrompt('');

    triggerMediumHaptic();
    Keyboard.dismiss();
    setLoading(true);
    setImageUrl(null);
    setErrorText(null);
    setExpanded(false);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const endpointMap: Record<string, string> = {
        krea2: '/api/krea2',
        'flux-edit': '/api/flux_edit',
        ideogram4: '/api/ideogram4',
      };
      const url = endpointMap[model.toLowerCase()] || '/api/generation';
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: currentPrompt,
          aspectRatio,
          referenceImage: referenceImages[0] || null,
          referenceImages,
          canvasRegions,
          model,
          quality,
        }),
      });

      let data: any = null;
      try {
        data = await response.json();
      } catch {
        throw new Error(`Unexpected response from server (${response.status})`);
      }

      if (response.ok && data?.success && data?.imageUrl) {
        triggerSuccessHaptic();
        setImageUrl(data.imageUrl);
        await persistChatSnapshot({
          prompt: '',
          activePrompt: displayPrompt,
          imageUrl: data.imageUrl,
        });
      } else {
        setErrorText(data?.error || `Failed to generate image (${response.status})`);
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        setErrorText('Generation cancelled');
      } else {
        console.error('Network error:', error);
        setErrorText(error.message || 'Network request failed. Check your connection.');
      }
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  };

  return (
    <AestheticBackdrop fullWindowAlign={true} style={{ paddingTop: insets.top }}>
      {/* Top Bar */}
      <View className="w-full max-w-[680px] self-center flex-row items-center justify-between px-4 pt-2 pb-3 z-20">
        <TouchableOpacity
          onPress={() => {
            triggerLightHaptic();
            (navigation as any).toggleDrawer();
          }}
          activeOpacity={0.75}
          className="w-10 h-10 rounded-full items-center justify-center border bg-[#b2ff59]/10 backdrop-blur-md border-[#b2ff59]/30"
        >
          <Feather name="grid" size={18} color="#b2ff59" />
        </TouchableOpacity>
        <View className="items-center flex-1 mx-3">
          <Text className="text-[10px] tracking-widest uppercase text-[#b2ff59] font-bold font-display">
            Generation · {model}
          </Text>
          <Text
            numberOfLines={1}
            className="text-[16px] font-bold text-white mt-0.5 font-display tracking-tight"
          >
            {activePrompt || 'New generation'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => {
            triggerLightHaptic();
            void handleCreateNewChat();
          }}
          activeOpacity={0.75}
          className="w-10 h-10 rounded-full items-center justify-center border bg-[#b2ff59] border-white/40"
          style={GLASS_SHADOWS.limeGlowButton}
        >
          <Feather name="plus" size={18} color="#0b1405" />
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1 z-10 w-full"
        contentContainerStyle={{ paddingBottom: 24, paddingTop: 2 }}
        onLayout={(e) => setContainerHeight(e.nativeEvent.layout.height)}
        onContentSizeChange={(_, h) => setContentHeight(h)}
        scrollEnabled={contentHeight > containerHeight + 5}
        showsVerticalScrollIndicator={false}
        bounces={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <View className="w-full max-w-[680px] self-center">
          {/* Empty State */}
          {!imageUrl && !loading && !errorText ? (
            <View className="items-center px-4 pt-10">
              {/* Liquid Glass Emblem */}
              <View className="w-[66px] h-[66px] rounded-full bg-[#b2ff59] shadow-[0_0_40px_rgba(178,255,89,0.6)] border border-white/50 mb-6 items-center justify-center">
                <Feather name="zap" size={28} color="#0b1405" />
              </View>
              <Text className="text-[22px] font-bold text-white mb-3 tracking-tight font-display">
                Nothing generated yet
              </Text>
              <Text className="text-[14px] text-[#bababa] text-center max-w-[310px] leading-5 mb-6 font-sans">
                Write a prompt, attach references, or compose a layout in Reference Canvas to control where things go.
              </Text>

              <View className="flex-row flex-wrap justify-center gap-2">
                {suggestions.map((text, i) => (
                  <TouchableOpacity
                    key={i}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setPrompt(text);
                    }}
                    className="px-[15px] py-2 rounded-full bg-[#b2ff59]/10 border border-[#b2ff59]/30 shadow-sm backdrop-blur-md active:bg-[#b2ff59]/25 active:border-[#b2ff59]/60"
                  >
                    <Text className="text-xs font-semibold text-[#b2ff59] font-sans">{text}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : (
            <View className="px-4 pt-0">
              {/* Status / Results */}
              {loading && <ImageSkeleton aspectRatio={aspectRatio} previewWidth={previewWidth} />}

              {errorText && (
                <View className="mt-2 p-4 rounded-[20px] bg-red-950/50 border border-red-400/35 backdrop-blur-md">
                  <View className="flex-row items-start gap-3">
                    <View className="w-8 h-8 rounded-full bg-red-500/20 border border-red-400/40 items-center justify-center">
                      <Feather name="alert-circle" size={16} color="#f87171" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-white text-xs font-bold uppercase tracking-wider font-display">
                        Generation Notice
                      </Text>
                      <Text className="text-red-200/90 mt-1 text-[13px] leading-5 font-sans">
                        {errorText}
                      </Text>
                    </View>
                  </View>
                  <View className="flex-row items-center justify-end gap-2 mt-3">
                    <TouchableOpacity
                      onPress={() => setErrorText(null)}
                      className="px-3 py-1.5 rounded-full bg-white/10 border border-white/15"
                    >
                      <Text className="text-white text-xs font-medium font-sans">Dismiss</Text>
                    </TouchableOpacity>
                    {activePrompt && (
                      <TouchableOpacity
                        onPress={() => void generateImage(activePrompt)}
                        className="flex-row items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#b2ff59]"
                      >
                        <Feather name="refresh-cw" size={12} color="#0b1405" />
                        <Text className="text-[#0b1405] text-xs font-bold font-display">Retry</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}

              {imageUrl && (
                <PreviewGlassFrame
                  aspectRatio={aspectRatio}
                  previewWidth={previewWidth}
                  contentClassName="p-2"
                >
                  <Image
                    source={{ uri: imageUrl }}
                    style={{ width: '100%', height: '100%', borderRadius: 16 }}
                    resizeMode="cover"
                  />
                  <TouchableOpacity
                    onPress={() => void Linking.openURL(imageUrl)}
                    className="absolute bottom-4 right-4 flex-row items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/75 border border-white/20"
                  >
                    <Feather name="external-link" size={12} color="#b2ff59" />
                    <Text className="text-white text-[11px] font-semibold font-sans">Open</Text>
                  </TouchableOpacity>
                </PreviewGlassFrame>
              )}

              {activePrompt && (loading || imageUrl || errorText) && (
                <View
                  className="mt-3 p-4 bg-[#0e170d]/85 border border-[#b2ff59]/35 rounded-[22px] backdrop-blur-md"
                  style={GLASS_SHADOWS.recap}
                >
                  <View className="flex-row items-center justify-between mb-2">
                    <View className="flex-row items-center gap-2">
                      <Feather name="command" size={13} color="#b2ff59" />
                      <Text className="text-[10px] font-bold text-[#b2ff59] uppercase tracking-widest font-mono">
                        Prompt
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <TouchableOpacity
                        onPress={() => setPrompt(activePrompt)}
                        className="flex-row items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#b2ff59]/10 border border-[#b2ff59]/30"
                      >
                        <Feather name="edit-3" size={11} color="#b2ff59" />
                        <Text className="text-[11px] font-medium text-[#b2ff59] font-sans">Reuse</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => void copyPrompt(activePrompt)}
                        className="flex-row items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#b2ff59]/10 border border-[#b2ff59]/30"
                      >
                        <Feather name={copied ? 'check' : 'copy'} size={11} color="#b2ff59" />
                        <Text className="text-[11px] font-medium font-sans text-[#b2ff59]">
                          {copied ? 'Copied!' : 'Copy'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <Text className="text-white text-[13.5px] font-medium leading-5 font-sans">
                    {activePrompt}
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Prompt Bar (Liquid Glass Dock) */}
      <Animated.View
        className="px-4 pt-2 z-30 w-full max-w-[680px] self-center"
        style={{
          paddingBottom: Animated.add(
            keyboardHeightAnim,
            keyboardHeightAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [
                Math.max(insets.bottom, GLASS_LAYOUT.dockBottomMin),
                GLASS_LAYOUT.dockBottomMin,
              ],
              extrapolate: 'clamp',
            })
          ),
        }}
      >
        <View
          className="bg-[#091209]/90 border border-white/20 rounded-[32px] backdrop-blur-2xl"
          style={GLASS_SHADOWS.dock}
        >
          <View className="rounded-[31px] overflow-hidden">
          {/* Expanded Panel */}
          {expanded && (
            <View className="px-4 pt-4 pb-2">
              {/* Model */}
              <View className="mb-4">
                <Text className="text-[10px] font-bold tracking-widest uppercase text-[#8a8385] mb-2 font-display">
                  Model
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  className="flex-row flex-nowrap"
                  contentContainerStyle={{ gap: 8 }}
                >
                  {models.map((m) => (
                    <TouchableOpacity
                      key={m.name}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setModel(m.name);
                      }}
                      className={`flex-row items-center gap-1.5 px-3 py-2 rounded-full border ${
                        model === m.name
                          ? 'bg-[#b2ff59]/20 border-[#b2ff59]/70 shadow-[0_0_12px_rgba(178,255,89,0.3)]'
                          : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <View
                        className="w-4 h-4 rounded-[5px] items-center justify-center"
                        style={{
                          backgroundColor: model === m.name ? '#b2ff59' : 'rgba(178, 255, 89, 0.2)',
                        }}
                      >
                        <Text
                          className={`text-[8px] font-bold font-mono ${
                            model === m.name ? 'text-[#0b1405]' : 'text-[#b2ff59]'
                          }`}
                        >
                          {m.short}
                        </Text>
                      </View>
                      <Text
                        className={`text-xs font-medium font-sans ${
                          model === m.name ? 'text-white font-bold' : 'text-[#bababa]'
                        }`}
                      >
                        {m.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Canvas Switch */}
              <View className="flex-row items-center justify-between py-3 border-t border-b border-white/10 mb-4">
                <View className="flex-1 pr-3">
                  <Text className="text-[13px] font-bold text-white font-display">Reference Canvas</Text>
                  <Text className="text-[11px] text-[#8a8385] mt-0.5 font-sans">
                    Compose regions for the model to follow
                  </Text>
                </View>
                <Switch
                  value={canvasEnabled}
                  onValueChange={(val) => {
                    triggerSelectionHaptic();
                    setCanvasEnabled(val);
                    if (val) setCanvasModalVisible(true);
                  }}
                  trackColor={{ false: 'rgba(255,255,255,0.12)', true: '#b2ff59' }}
                  thumbColor="white"
                  ios_backgroundColor="rgba(255,255,255,0.12)"
                />
              </View>

              {/* Aspect Ratio */}
              <View className="mb-4">
                <Text className="text-[10px] font-bold tracking-widest uppercase text-[#8a8385] mb-2 font-display">
                  Aspect ratio
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {aspectRatios.map((ratio) => (
                    <TouchableOpacity
                      key={ratio}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setAspectRatio(ratio);
                      }}
                      className={`flex-row items-center gap-1.5 px-3 py-2 rounded-full border ${
                        aspectRatio === ratio
                          ? 'bg-[#b2ff59]/20 border-[#b2ff59]/70 shadow-[0_0_12px_rgba(178,255,89,0.3)]'
                          : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <View
                        className={`border-[1.5px] rounded-[2.5px] ${
                          aspectRatio === ratio ? 'border-[#b2ff59]' : 'border-[#bababa]'
                        }`}
                        style={{
                          width: ratio === '16:9' ? 16 : ratio === '4:5' ? 11 : ratio === '9:16' ? 9 : 13,
                          height: ratio === '16:9' ? 9 : ratio === '4:5' ? 14 : ratio === '9:16' ? 16 : 13,
                        }}
                      />
                      <Text
                        className={`text-xs font-medium font-mono ${
                          aspectRatio === ratio ? 'text-white font-bold' : 'text-[#bababa]'
                        }`}
                      >
                        {ratio}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Quality */}
              <View className="mb-2">
                <Text className="text-[10px] font-bold tracking-widest uppercase text-[#8a8385] mb-2 font-display">
                  Quality
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {qualities.map((q) => (
                    <TouchableOpacity
                      key={q.name}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setQuality(q.name);
                      }}
                      className={`flex-row items-center gap-1.5 px-3 py-2 rounded-full border ${
                        quality === q.name
                          ? 'bg-[#b2ff59]/20 border-[#b2ff59]/70 shadow-[0_0_12px_rgba(178,255,89,0.3)]'
                          : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <Feather
                        name={q.icon}
                        size={13}
                        color={quality === q.name ? '#b2ff59' : '#bababa'}
                      />
                      <Text
                        className={`text-xs font-medium font-sans ${
                          quality === q.name ? 'text-white font-bold' : 'text-[#bababa]'
                        }`}
                      >
                        {q.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
          )}

          {/* Selected Reference Images Carousel */}
          {referenceImages.length > 0 && (
            <View className="px-4 pt-3 pb-2 border-b border-white/10">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-[10px] font-bold tracking-widest uppercase text-[#8a8385] font-display">
                  Reference Images ({referenceImages.length}/2)
                </Text>
                <TouchableOpacity onPress={() => setReferenceImages([])}>
                  <Text className="text-[11px] font-bold text-[#b2ff59] font-display">Clear all</Text>
                </TouchableOpacity>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {referenceImages.map((uri, index) => (
                  <View
                    key={`${uri.slice(0, 32)}-${index}`}
                    className="relative w-12 h-12 rounded-[10px] overflow-hidden border border-white/20"
                  >
                    <Image source={{ uri }} className="w-full h-full" resizeMode="cover" />
                    <TouchableOpacity
                      onPress={() => removeImage(index)}
                      className="absolute top-1 right-1 bg-black/80 rounded-full w-4 h-4 items-center justify-center border border-white/40"
                    >
                      <Feather name="x" size={10} color="white" />
                    </TouchableOpacity>
                  </View>
                ))}
                {referenceImages.length < 2 && (
                  <TouchableOpacity
                    onPress={() => void pickImage()}
                    className="w-12 h-12 rounded-[10px] border border-dashed border-white/30 items-center justify-center bg-white/5"
                  >
                    <Feather name="plus" size={16} color="#bababa" />
                  </TouchableOpacity>
                )}
              </ScrollView>
            </View>
          )}

          {/* Main Prompt Row */}
          <View className="flex-row items-end px-3.5 py-3">
            <TouchableOpacity
              onPress={() => void pickImage()}
              className="w-10 h-10 rounded-[10px] border-[1.5px] border-dashed border-[#b2ff59]/35 items-center justify-center bg-[#b2ff59]/5 mr-2.5"
            >
              {referenceImages.length > 0 ? (
                <View className="relative w-full h-full rounded-[8px] overflow-hidden">
                  <Image
                    source={{ uri: referenceImages[referenceImages.length - 1] }}
                    className="w-full h-full"
                    resizeMode="cover"
                  />
                  {referenceImages.length > 1 && (
                    <View className="absolute inset-0 bg-black/60 items-center justify-center">
                      <Text className="text-white text-[10px] font-bold font-mono">
                        +{referenceImages.length}
                      </Text>
                    </View>
                  )}
                </View>
              ) : (
                <Feather name="image" size={18} color="#b2ff59" />
              )}
            </TouchableOpacity>

            <View className="flex-1 justify-center mr-2">
              {canvasRegions.length > 0 && (
                <View className="flex-row items-center mb-1">
                  <View className="flex-row items-center rounded-full bg-[#162713] border border-[#b2ff59]/60 shadow-[0_0_10px_rgba(178,255,89,0.25)]">
                    <TouchableOpacity
                      onPress={() => setCanvasModalVisible(true)}
                      className="flex-row items-center gap-1.5 pl-3 pr-2 py-1"
                    >
                      <Feather name="layers" size={12} color="#b2ff59" />
                      <Text className="text-[11.5px] font-bold text-white font-display">
                        Layout · {canvasRegions.length}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        setCanvasRegions([]);
                        setCanvasEnabled(false);
                      }}
                      className="pr-2.5 pl-1.5 py-1 border-l border-white/20"
                    >
                      <Feather name="x" size={12} color="#bababa" />
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              <TextInput
                className="text-white text-[14px] font-sans font-medium max-h-[110px] min-h-[40px] py-1.5 px-1"
                placeholder="Describe the shot, scene, or edit…"
                placeholderTextColor="#8a8385"
                multiline
                scrollEnabled={true}
                value={prompt}
                onChangeText={setPrompt}
                onFocus={() => setExpanded(false)}
                onKeyPress={(e: any) => {
                  if (
                    Platform.OS === 'web' &&
                    e.nativeEvent?.key === 'Enter' &&
                    (e.nativeEvent?.ctrlKey || e.nativeEvent?.metaKey)
                  ) {
                    e.preventDefault?.();
                    void generateImage();
                  }
                }}
                style={[
                  { textAlignVertical: 'top' },
                  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null,
                ]}
              />
            </View>

            <View className="flex-row items-center gap-2">
              <TouchableOpacity
                className="w-10 h-10 items-center justify-center"
                onPress={() => {
                  triggerSelectionHaptic();
                  setExpanded(!expanded);
                }}
              >
                <Feather name={expanded ? 'chevron-down' : 'chevron-up'} size={24} color="#b2ff59" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => (loading ? stopGeneration() : void generateImage())}
                disabled={!loading && !canGenerate}
                activeOpacity={0.7}
                className={`w-10 h-10 rounded-full bg-[#b2ff59] items-center justify-center border border-white/40 ${
                  !loading && !canGenerate ? 'opacity-45' : 'opacity-100'
                }`}
                style={GLASS_SHADOWS.limeGlowSm}
              >
                {loading ? (
                  <View className="w-3.5 h-3.5 bg-[#0b1405] rounded-[3px]" />
                ) : (
                  <Feather name="arrow-up" size={20} color="#0b1405" />
                )}
              </TouchableOpacity>
            </View>
          </View>
          </View>
        </View>
      </Animated.View>

      <ReferenceCanvasModal
        visible={canvasModalVisible}
        onClose={() => setCanvasModalVisible(false)}
        aspectRatio={aspectRatio}
        regions={canvasRegions}
        onSaveRegions={(newRegions) => {
          setCanvasRegions(newRegions);
          setCanvasEnabled(newRegions.length > 0);
        }}
      />
    </AestheticBackdrop>
  );
}
