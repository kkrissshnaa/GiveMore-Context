import { Feather } from '@expo/vector-icons';
import type { Session } from '@supabase/supabase-js';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Drawer, DrawerContentScrollView } from 'expo-router/drawer';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import '../../global.css';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { AestheticBackdrop } from '../components/AestheticBackdrop';
import { AppSplashOverlay } from '../components/AppSplashOverlay';
import { chatEvents } from '../lib/chatEvents';
import { ChatItem, deleteChat, getChats } from '../lib/chatService';
import { triggerLightHaptic, triggerSelectionHaptic } from '../lib/haptics';

if (Platform.OS !== 'web' || typeof window !== 'undefined') {
  void SplashScreen.preventAutoHideAsync().catch(() => {});
}

function NavItem({
  icon,
  label,
  badge,
  active,
  onPress,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  badge?: string;
  active?: boolean;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      className={`will-change-pressable flex-row items-center justify-between px-3.5 py-2.5 rounded-xl mb-1.5 border ${active
        ? 'bg-[#b2ff59]/15 border-[#b2ff59]/40'
        : 'bg-white/[0.03] border-white/[0.05]'
        }`}
    >
      <View className="flex-row items-center gap-3">
        <Feather name={icon} size={17} color="#b2ff59" />
        <Text className="text-white text-xs font-semibold font-sans">{label}</Text>
      </View>
      {badge && (
        <View className="bg-[#b2ff59]/20 border border-[#b2ff59]/40 px-2 py-0.5 rounded-full">
          <Text className="text-[#b2ff59] text-[10px] font-bold font-mono">{badge}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

function CustomDrawerContent(props: any) {
  const insets = useSafeAreaInsets();
  const [history, setHistory] = useState<ChatItem[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [session, setSession] = useState<Session | null>(null);

  const activeRouteName = props.state?.routes?.[props.state?.index]?.name;

  const fetchInitialChats = useCallback(async () => {
    const initial = await getChats(10, 0);
    setHistory(initial);
    setPage(0);
    setHasMore(initial.length === 10);
  }, []);

  const fetchMoreChats = async () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    const nextPage = page + 1;
    const more = await getChats(10, nextPage * 10);
    if (more.length > 0) {
      setHistory((prev) => [...prev, ...more]);
      setPage(nextPage);
      setHasMore(more.length === 10);
    } else {
      setHasMore(false);
    }
    setLoadingMore(false);
  };

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      const initial = await getChats(10, 0);
      if (!active) return;
      setHistory(initial);
      setPage(0);
      setHasMore(initial.length === 10);
    };
    void loadInitial();
    const unsub = chatEvents.subscribe((event) => {
      if (
        event.type === 'CHAT_SAVED' ||
        event.type === 'NEW_CHAT' ||
        event.type === 'CHATS_CLEARED'
      ) {
        void fetchInitialChats();
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [fetchInitialChats]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session ?? null);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleNewChat = () => {
    triggerLightHaptic();
    chatEvents.emitNewChat();
    props.navigation.navigate('index');
    props.navigation.closeDrawer();
  };

  const handleSelectChat = (chatItem: ChatItem) => {
    triggerSelectionHaptic();
    chatEvents.emitLoadChat(chatItem);
    props.navigation.navigate('index');
    props.navigation.closeDrawer();
  };

  const handleDeleteChat = async (id: string) => {
    triggerLightHaptic();
    await deleteChat(id);
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const isCloseToBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 50;
    if (isCloseToBottom) {
      void fetchMoreChats();
    }
  };

  return (
    <AestheticBackdrop
      gradientColors={['#050906', '#0b140c', '#040705']}
      fullWindowAlign={false}
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <DrawerContentScrollView
        {...props}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 }}
        onScroll={handleScroll}
        scrollEventThrottle={200}
      >
        {/* Logo */}
        <View className="px-1 pt-1 pb-5 items-start">
          <Image
            source={require('../../assets/images/logo-wordmark.png')}
            style={{ width: 135, height: 60 }}
            contentFit="contain"
            transition={0}
            accessibilityLabel="GiveMore Context"
          />
        </View>

        {/* New Generation Button */}
        <TouchableOpacity
          onPress={handleNewChat}
          activeOpacity={0.8}
          className="flex-row items-center gap-3 px-3 py-3 mb-5 rounded-[16px] bg-[#b2ff59]/15 border border-[#b2ff59]/40"
        >
          <View className="w-[30px] h-[30px] rounded-full bg-[#b2ff59] items-center justify-center shadow-lg shadow-[#b2ff59]/40">
            <Feather name="plus" size={14} color="#0b1405" />
          </View>
          <Text className="text-[13.5px] font-bold text-white font-display">New generation</Text>
        </TouchableOpacity>

        {/* Nav Items */}
        <View className="flex-col gap-1">
          <NavItem
            icon="zap"
            label="Studio"
            active={activeRouteName === 'index'}
            onPress={() => {
              props.navigation.navigate('index');
              props.navigation.closeDrawer();
            }}
          />
          <NavItem
            icon="compass"
            label="Explore"
            onPress={() => {
              props.navigation.closeDrawer();
              router.push('/(tabs)/explore');
            }}
          />
          <NavItem
            icon="settings"
            label="Settings"
            onPress={() => {
              props.navigation.closeDrawer();
              router.push('/(tabs)/settings');
            }}
          />
        </View>

        {/* History Header & List */}
        <View className="h-[1px] bg-white/10 my-4 mx-2" />
        <Text className="px-2 mb-2 text-[10px] font-bold uppercase tracking-widest text-[#8a8385] font-display">
          Recent Generations ({history.length})
        </Text>

        {history.length > 0 ? (
          <>
            {history.map((chat) => (
              <View
                key={chat.id}
                className="flex-row items-center gap-2 px-3 py-2.5 mb-1.5 rounded-[14px] bg-white/5 border border-white/5"
              >
                <TouchableOpacity
                  onPress={() => handleSelectChat(chat)}
                  activeOpacity={0.75}
                  className="flex-1 flex-row items-center gap-2.5 overflow-hidden"
                >
                  <Feather name="message-square" size={15} color="#b2ff59" />
                  <View className="flex-1 overflow-hidden">
                    <Text className="text-[13px] font-medium text-white font-sans" numberOfLines={1}>
                      {chat.title}
                    </Text>
                    <Text className="text-[10px] font-semibold text-[#8a8385] mt-0.5 uppercase tracking-wider font-mono">
                      {chat.model} · {new Date(chat.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => void handleDeleteChat(chat.id)}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  className="w-6 h-6 rounded-full items-center justify-center bg-white/5"
                >
                  <Feather name="x" size={12} color="#8a8385" />
                </TouchableOpacity>
              </View>
            ))}
            {loadingMore && (
              <View className="py-3 items-center">
                <ActivityIndicator size="small" color="#b2ff59" />
              </View>
            )}
          </>
        ) : (
          <View className="px-3 py-4 rounded-[14px] bg-white/[0.03] border border-white/[0.05]">
            <Text className="text-[12px] text-[#8a8385] font-sans leading-4">
              Your saved generations will appear here for quick remixing.
            </Text>
          </View>
        )}
      </DrawerContentScrollView>

      {/* Account Bottom */}
      <View className="p-4 border-t border-white/5 mb-2">
        {(() => {
          const user = session?.user;
          const displayName =
            (user?.user_metadata?.full_name as string | undefined)?.trim() ||
            user?.email?.split('@')[0] ||
            'Guest Studio';
          const subtitle = user?.email || 'Sign in to sync history';
          const initials = displayName
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() || '')
            .join('') || 'GM';

          return (
            <View className="flex-row items-center gap-2 px-3 py-3 rounded-[16px] bg-white/5 border border-white/10">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  triggerLightHaptic();
                  props.navigation.closeDrawer();
                  router.push('/(auth)/signin');
                }}
                className="flex-1 flex-row items-center gap-3 overflow-hidden"
              >
                <View className="w-[34px] h-[34px] rounded-full bg-[#182813] items-center justify-center border border-[#b2ff59]/40">
                  <Text className="text-[12.5px] font-bold text-[#b2ff59] font-display">{initials}</Text>
                </View>
                <View className="flex-1 overflow-hidden">
                  <Text className="text-[12.5px] font-bold text-white font-display" numberOfLines={1}>
                    {displayName}
                  </Text>
                  <Text className="text-[10.5px] font-bold text-[#b2ff59] mt-0.5 font-sans" numberOfLines={1}>
                    {subtitle}
                  </Text>
                </View>
              </TouchableOpacity>

              {user ? (
                <TouchableOpacity
                  onPress={() => {
                    triggerLightHaptic();
                    void supabase.auth.signOut();
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  className="w-8 h-8 rounded-full bg-white/5 border border-white/10 items-center justify-center"
                >
                  <Feather name="log-out" size={14} color="#b2ff59" />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={() => {
                    triggerLightHaptic();
                    props.navigation.closeDrawer();
                    router.push('/(auth)/signin');
                  }}
                >
                  <Feather name="chevron-right" size={15} color="#8a8385" />
                </TouchableOpacity>
              )}
            </View>
          );
        })()}
      </View>
    </AestheticBackdrop>
  );
}

export default function RootLayout() {
  const [showSplashOverlay, setShowSplashOverlay] = useState(true);

  useEffect(() => {
    try {
      if (Platform.OS !== 'web') {
        SplashScreen.setOptions({ duration: 250, fade: true });
      }
    } catch {
      // Ignore if host runtime (e.g. Expo Go) does not implement setOptions
    }
    void SplashScreen.hideAsync().catch(() => {});
  }, []);

  const handleSplashFinish = useCallback(() => {
    setShowSplashOverlay(false);
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Drawer
        drawerContent={(props) => <CustomDrawerContent {...props} />}
        screenOptions={{
          headerShown: false,
          drawerStyle: {
            backgroundColor: '#050906',
            width: '76%',
            maxWidth: 300,
          },
          sceneStyle: {
            backgroundColor: '#050906',
          },
        }}
      >
        <Drawer.Screen name="index" />
        <Drawer.Screen name="(auth)/signin" />
        <Drawer.Screen name="(auth)/signup" />
        <Drawer.Screen name="(tabs)" />
      </Drawer>
      {showSplashOverlay && <AppSplashOverlay onFinish={handleSplashFinish} />}
    </GestureHandlerRootView>
  );
}
