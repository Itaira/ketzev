import type { BottomTabBarProps } from 'expo-router/tabs';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from './theme';

const liquid = isLiquidGlassAvailable();
/** Each tab is wide and the capsule is slim: long, not tall. */
const ITEM = 64;
const HEIGHT = 50;
const PAD = 5;

/** Icons per tab, outline when idle and filled when selected. */
export const TAB_ICONS: Record<string, { idle: SFSymbol; on: SFSymbol }> = {
  index: { idle: 'sun.max', on: 'sun.max.fill' },
  plan: { idle: 'calendar', on: 'calendar' },
  run: { idle: 'figure.run', on: 'figure.run' },
  fuel: { idle: 'fork.knife', on: 'fork.knife' },
  coach: { idle: 'text.bubble', on: 'text.bubble.fill' },
};

/**
 * The tab bar: a small Liquid Glass capsule, centred, icons only, with a soft
 * highlight that glides to the selected tab. The owner found the system bar
 * too bulky. It stays left to right in both languages, like the system bar did.
 */
export function GlassTabBar({ state, descriptors, navigateToTab }: BottomTabBarProps) {
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const x = useSharedValue(state.index * ITEM);
  useEffect(() => {
    x.set(withTiming(state.index * ITEM, { duration: 260, easing: Easing.out(Easing.cubic) }));
  }, [state.index, x]);
  const highlight = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  const width = state.routes.length * ITEM + PAD * 2;
  const shape = { width, height: HEIGHT, borderRadius: HEIGHT / 2, borderCurve: 'continuous' as const, overflow: 'hidden' as const };
  const items = (
    <View style={{ flexDirection: 'row', paddingHorizontal: PAD, alignItems: 'center', height: HEIGHT, direction: 'ltr' }}>
      <Animated.View
        pointerEvents="none"
        style={[
          { position: 'absolute', left: PAD, top: 5, width: ITEM, height: HEIGHT - 10, borderRadius: (HEIGHT - 10) / 2, backgroundColor: dark ? 'rgba(255,255,255,0.14)' : 'rgba(43,80,240,0.12)' },
          highlight,
        ]}
      />
      {state.routes.map((route, i) => {
        const on = state.index === i;
        const icon = TAB_ICONS[route.name] ?? { idle: 'circle', on: 'circle.fill' };
        const label = descriptors[route.key]?.options.title ?? route.name;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={label}
            onPress={() => {
              if (on) return;
              Haptics.selectionAsync();
              navigateToTab(route.key);
            }}
            style={{ width: ITEM, height: HEIGHT, alignItems: 'center', justifyContent: 'center' }}>
            <SymbolView name={on ? icon.on : icon.idle} size={20} tintColor={on ? c.signal : c.muted} />
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom - 6, 10), alignItems: 'center' }}>
      {/* A soft shadow lifts the capsule off the page without making it heavy. */}
      <View
        pointerEvents="box-none"
        style={{
          borderRadius: HEIGHT / 2,
          shadowColor: '#0B1020',
          shadowOpacity: dark ? 0.45 : 0.14,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
        }}>
      {liquid ? (
        <GlassView glassEffectStyle="regular" colorScheme={dark ? 'dark' : 'light'} tintColor={dark ? 'rgba(28,30,36,0.55)' : 'rgba(255,255,255,0.62)'} isInteractive style={shape}>
          {items}
        </GlassView>
      ) : (
        <View style={[shape, { borderWidth: 1, borderColor: c.hairline }]}>
          <BlurView intensity={60} tint={dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
          {items}
        </View>
      )}
      </View>
    </View>
  );
}
