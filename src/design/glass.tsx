/**
 * The glass layer of the third pass (docs/directions/glass.md, docs/design-system.md).
 *
 * Two materials, following Apple's split:
 *  - Content panels (cards, the session card, sheets) are a frosted blur with a light
 *    rim. A blur is safe to fade in; Liquid Glass stops rendering under opacity < 1.
 *  - Controls (the Start pill, round buttons) are real Liquid Glass on iOS 26+.
 */
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { LinearGradient } from 'expo-linear-gradient';
import { AppleMaps } from 'expo-maps';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, SlideInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useWindowDimensions } from 'react-native';

import type { RunPoint } from '@/domain/types';
import { useApp } from '@/state/store';
import { loadPoints } from '@/storage/db';

import { Txt, useTheme } from './theme';
import { glass, motion, overMap, radius, space } from './tokens';

const liquid = isLiquidGlassAvailable();

// ───────────────────────── Cards ─────────────────────────

/**
 * A frosted card. `onMap` is for cards that sit over the map: clearer glass and
 * light text in both themes.
 */
export function GlassCard({
  children,
  style,
  onMap,
  intensity = 40,
}: {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onMap?: boolean;
  intensity?: number;
}) {
  const { c, dark } = useTheme();
  return (
    <View
      style={[
        {
          borderRadius: radius.block,
          borderCurve: 'continuous',
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: onMap ? overMap.cardEdge : dark ? glass.edge.dark : glass.edge.light,
          padding: space.lg,
        },
        style,
      ]}>
      <BlurView intensity={intensity} tint={onMap || dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: onMap ? overMap.card : c.surface }]} />
      {children}
    </View>
  );
}

// ───────────────────────── Controls ─────────────────────────

/** A pressable that dims while pressed instead of bouncing. */
export function Press({
  children,
  onPress,
  style,
  label,
  disabled,
  haptic = 'selection',
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  label?: string;
  disabled?: boolean;
  haptic?: 'selection' | 'impact' | 'none';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled || !onPress}
      onPress={() => {
        if (haptic === 'selection') Haptics.selectionAsync();
        else if (haptic === 'impact') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress?.();
      }}
      style={({ pressed }) => [{ opacity: disabled ? 0.4 : pressed ? motion.pressedOpacity : 1 }, style]}>
      {children}
    </Pressable>
  );
}

/** The primary action: a full-width pill of cobalt glass. One per screen. */
export function GlassPill({
  label,
  onPress,
  icon = 'play.fill',
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: SFSymbol | null;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { dark } = useTheme();
  const tint = dark ? glass.pill : glass.pillLight;
  const inner = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: '100%' }}>
      {icon ? <SymbolView name={icon} size={15} tintColor="#FFFFFF" /> : null}
      <Txt variant="bodyStrong" color="#FFFFFF" style={{ fontSize: 17 }}>
        {label}
      </Txt>
    </View>
  );
  const shape: ViewStyle = { height: 54, borderRadius: radius.pill, borderCurve: 'continuous', overflow: 'hidden' };
  return (
    <Press onPress={onPress} disabled={disabled} label={label} haptic="impact" style={style}>
      {liquid ? (
        <GlassView glassEffectStyle="regular" tintColor={tint} isInteractive style={shape}>
          {inner}
        </GlassView>
      ) : (
        <View style={[shape, { backgroundColor: tint, borderWidth: 1, borderColor: glass.pillEdge }]}>{inner}</View>
      )}
    </Press>
  );
}

/** A round glass button for icons over the map or a sheet. */
export function GlassCircle({ icon, onPress, label, size = 40, onMap }: { icon: SFSymbol; onPress: () => void; label: string; size?: number; onMap?: boolean }) {
  const { c, dark } = useTheme();
  const color = onMap ? overMap.text : c.text;
  const shape: ViewStyle = { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' };
  return (
    <Press onPress={onPress} label={label}>
      {liquid ? (
        <GlassView glassEffectStyle="regular" colorScheme={onMap || dark ? 'dark' : 'light'} isInteractive style={shape}>
          <SymbolView name={icon} size={size * 0.42} tintColor={color} />
        </GlassView>
      ) : (
        <View style={[shape, { backgroundColor: onMap ? overMap.card : c.surface, borderWidth: 1, borderColor: onMap ? overMap.cardEdge : c.hairline }]}>
          <SymbolView name={icon} size={size * 0.42} tintColor={color} />
        </View>
      )}
    </Press>
  );
}

/** A small glass label, such as "Week 9 · Build", over the map. */
export function GlassChip({ children, onMap = true }: { children: React.ReactNode; onMap?: boolean }) {
  const { c, dark } = useTheme();
  const shape: ViewStyle = { height: 36, borderRadius: 18, paddingHorizontal: 14, justifyContent: 'center', flexDirection: 'row', alignItems: 'center', gap: 8 };
  if (liquid) {
    return (
      <GlassView glassEffectStyle="regular" colorScheme={onMap || dark ? 'dark' : 'light'} style={shape}>
        {children}
      </GlassView>
    );
  }
  return <View style={[shape, { backgroundColor: onMap ? overMap.card : c.surface, borderWidth: 1, borderColor: onMap ? overMap.cardEdge : c.hairline }]}>{children}</View>;
}

/**
 * Hold to start: light fills the pill from the leading edge while the finger is down.
 * Letting go early drains it. Reduce Motion shortens the hold, it does not remove it.
 */
export function HoldToStart({
  label,
  holdingLabel,
  onStart,
  duration = 900,
  tone = 'primary',
}: {
  label: string;
  holdingLabel: string;
  onStart: () => void;
  duration?: number;
  /** `neutral` is plain glass, for finishing rather than starting. */
  tone?: 'primary' | 'neutral';
}) {
  const { dark } = useTheme();
  const tint = tone === 'neutral' ? (dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)') : dark ? glass.pill : glass.pillLight;
  const progress = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [holding, setHolding] = useState(false);
  const fill = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const shape: ViewStyle = { height: 56, borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden', justifyContent: 'center' };
  const inner = (
    <>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.24)' }, fill]} />
      <Txt variant="bodyStrong" color={tone === 'neutral' && !dark ? '#0B1220' : '#FFFFFF'} center style={{ fontSize: 17 }}>
        {holding ? holdingLabel : label}
      </Txt>
    </>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={holdingLabel}
      // VoiceOver users activate with a double tap; holding is not required for them.
      onAccessibilityTap={onStart}
      onPressIn={() => {
        setHolding(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        progress.set(withTiming(1, { duration, easing: Easing.linear }));
        timer.current = setTimeout(() => {
          timer.current = null;
          setHolding(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          onStart();
          progress.set(0);
        }, duration);
      }}
      onPressOut={() => {
        if (!timer.current) return;
        clearTimeout(timer.current);
        timer.current = null;
        setHolding(false);
        progress.set(withTiming(0, { duration: 180 }));
      }}>
      {liquid ? (
        <GlassView glassEffectStyle="regular" tintColor={tint} style={shape}>
          {inner}
        </GlassView>
      ) : (
        <View style={[shape, { backgroundColor: tint, borderWidth: 1, borderColor: glass.pillEdge }]}>{inner}</View>
      )}
    </Pressable>
  );
}

// ───────────────────────── The map behind ─────────────────────────

type Coord = { latitude: number; longitude: number };

/** The route of the latest GPS run, or where the phone last was, or nothing yet. */
export function useBackdrop(): { route: RunPoint[] | null; center: Coord | null } {
  const runs = useApp((s) => s.runs);
  const last = useMemo(() => [...runs].filter((r) => !r.manual && r.kind !== 'strength' && r.distanceM > 300).sort((a, b) => b.startedAt - a.startedAt)[0], [runs]);
  const route = useMemo(() => {
    if (!last) return null;
    try {
      const pts = loadPoints(last.id);
      return pts.length > 1 ? pts : null;
    } catch {
      return null;
    }
  }, [last]);
  const [center, setCenter] = useState<Coord | null>(null);
  useEffect(() => {
    if (route) return;
    let alive = true;
    (async () => {
      const p = await Location.getForegroundPermissionsAsync();
      if (p.status !== 'granted') return;
      const pos = await Location.getLastKnownPositionAsync();
      if (alive && pos) setCenter({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
    })();
    return () => {
      alive = false;
    };
  }, [route]);
  return { route, center };
}

/** Fits a route into the top part of the map, leaving room for the card below it. */
function cameraFor(points: RunPoint[]): { coordinates: Coord; zoom: number } {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const p of points) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLon = Math.min(minLon, p.lon);
    maxLon = Math.max(maxLon, p.lon);
  }
  const span = Math.max(maxLat - minLat, (maxLon - minLon) * 0.8, 0.002);
  const zoom = Math.max(11, Math.min(16.5, Math.log2(360 / span) - 1.6));
  // Shift the camera south so the route sits in the upper part of the screen.
  return { coordinates: { latitude: (minLat + maxLat) / 2 - span * 0.45, longitude: (minLon + maxLon) / 2 }, zoom };
}

/**
 * The runner's map behind the top of a screen: Apple's dark map (navy in dark mode),
 * softly blurred, fading into the page. It is a picture: touches pass through.
 */
export function MapBackdrop({
  height,
  route,
  center,
  progress,
}: {
  height: number;
  route?: RunPoint[] | null;
  center?: Coord | null;
  /** 0–1: draw only this share of the route (the live run). */
  progress?: number;
}) {
  const { c, dark } = useTheme();
  const thin = useMemo(() => {
    if (!route || route.length < 2) return null;
    const step = Math.max(1, Math.floor(route.length / 500));
    return route.filter((_, i) => i % step === 0);
  }, [route]);
  const camera = useMemo(() => (thin ? cameraFor(thin) : center ? { coordinates: { latitude: center.latitude - 0.004, longitude: center.longitude }, zoom: 14.6 } : null), [thin, center]);
  const shown = thin && progress !== undefined ? thin.slice(0, Math.max(2, Math.round(thin.length * progress))) : thin;
  const routeColor = dark ? overMap.route.dark : overMap.route.light;
  const top = dark ? overMap.top.dark : overMap.top.light;

  return (
    <>
      {/* Pulling down past the top shows more of the band, never the white page behind it. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: -1600, height: 1600, left: 0, right: 0, backgroundColor: top }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height, direction: 'ltr', overflow: 'hidden' }}>
      {camera ? (
        <AppleMaps.View
          style={StyleSheet.absoluteFill}
          colorScheme={AppleMaps.MapColorScheme.DARK}
          cameraPosition={camera}
          polylines={shown ? [{ id: 'route', coordinates: shown.map((p) => ({ latitude: p.lat, longitude: p.lon })), color: routeColor, width: 6 }] : []}
          properties={{ pointsOfInterest: { including: [] }, isMyLocationEnabled: !thin }}
          uiSettings={{ compassEnabled: false, myLocationButtonEnabled: false, scaleBarEnabled: false, togglePitchEnabled: false }}
        />
      ) : (
        <LinearGradient colors={dark ? [...overMap.fallback.dark] : [...overMap.fallback.light]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      )}
      {dark ? <View style={[StyleSheet.absoluteFill, { backgroundColor: overMap.navy }]} /> : null}
      <BlurView intensity={10} tint="dark" style={StyleSheet.absoluteFill} />
      {/* The top edge settles into the band colour, so the seam above it never shows. */}
      <LinearGradient colors={[top, `${top}00`]} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 140 }} />
      <LinearGradient
        colors={[c.background + '00', c.background + '00', c.background]}
        locations={[0, 0.5, 0.98]}
        style={StyleSheet.absoluteFill}
      />
      </View>
    </>
  );
}

// ───────────────────────── The sheet ─────────────────────────

/**
 * Corner radius of recent iPhone screens. The sheet floats `SHEET_INSET` in from the
 * edges, so its corners use the screen's radius minus that inset and stay concentric
 * with the glass of the phone.
 */
const SCREEN_RADIUS = 58;
const SHEET_INSET = 8;

/**
 * A pop-up page as a floating sheet of frosted glass over the screen it came from.
 * Used instead of the system form sheet, which hid scrolling content under the
 * custom tab bar setup and whose corners could not match the screen.
 * Drag the grabber down, or tap above the sheet, to close.
 */
export function GlassSheet({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) {
  const { dark } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const drag = useSharedValue(0);
  const closing = useRef(false);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    drag.set(withTiming(height, { duration: reduce ? 0 : 240, easing: Easing.in(Easing.cubic) }));
    setTimeout(() => router.back(), reduce ? 0 : 220);
  };
  const pan = usePanGesture({
    runOnJS: true,
    activeOffsetY: 6,
    onUpdate: (e) => drag.set(Math.max(0, e.translationY)),
    onDeactivate: (e) => {
      if (e.translationY > 110 || e.velocityY > 900) close();
      else drag.set(withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) }));
    },
  });
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: drag.get() }] }));
  const radius = SCREEN_RADIUS - SHEET_INSET;

  return (
    <View style={{ flex: 1 }}>
      <Animated.View entering={reduce ? undefined : FadeIn.duration(220)} style={StyleSheet.absoluteFill}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.18)' }]} />
      </Animated.View>
      <Animated.View
        entering={reduce ? undefined : SlideInDown.duration(360).easing(Easing.out(Easing.cubic))}
        style={[
          {
            position: 'absolute',
            left: SHEET_INSET,
            right: SHEET_INSET,
            bottom: SHEET_INSET,
            top: insets.top + 10,
            borderRadius: radius,
            borderCurve: 'continuous',
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: dark ? glass.sheetRim.dark : glass.sheetRim.light,
          },
          sheetStyle,
        ]}>
        <BlurView intensity={55} tint={dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: dark ? glass.sheet.dark : glass.sheet.light }]} />
        <GestureDetector gesture={pan}>
          <View style={{ height: 22, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 38, height: 5, borderRadius: 3, backgroundColor: dark ? 'rgba(255,255,255,0.3)' : 'rgba(15,23,42,0.2)' }} />
          </View>
        </GestureDetector>
        <SheetClose.Provider value={close}>
          <View style={{ flex: 1 }}>{children}</View>
          {footer ? <View style={{ position: 'absolute', left: 16, right: 16, bottom: Math.max(insets.bottom - 6, 14) }}>{footer}</View> : null}
        </SheetClose.Provider>
      </Animated.View>
    </View>
  );
}

/** Lets content inside a sheet close it with the same slide-down. */
export const SheetClose = React.createContext<() => void>(() => router.back());
export const useSheetClose = () => React.useContext(SheetClose);

/** The round close button for a sheet: closes with the sheet's slide-down. */
export function SheetCloseButton({ label }: { label: string }) {
  const close = useSheetClose();
  return <GlassCircle icon="xmark" label={label} onPress={close} size={42} />;
}
