import * as Haptics from 'expo-haptics';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import React from 'react';
import { Pressable, ScrollView, View, type ViewStyle, type StyleProp } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassCard } from './glass';
import { Figure, Txt, useTheme } from './theme';
import { glass, motion, space } from './tokens';

/** Full-screen container with the theme background and safe-area padding. */
export function Screen({
  children,
  scroll = true,
  style,
  bottomInset = 96,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Room for the floating tab bar. */
  bottomInset?: number;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const padding = { paddingTop: insets.top + space.md, paddingHorizontal: space.lg };
  if (!scroll) {
    return <View style={[{ flex: 1, backgroundColor: c.background }, padding, style]}>{children}</View>;
  }
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.background }}
      contentContainerStyle={[padding, { paddingBottom: insets.bottom + bottomInset }, style]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

/** A card of frosted glass: white in light mode, dark grey in dark mode. */
export function Block({ children, style, onMap }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; raised?: boolean; onMap?: boolean }) {
  return (
    <GlassCard style={style} onMap={onMap}>
      {children}
    </GlassCard>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[{ height: 1, backgroundColor: c.hairline }, style]} />;
}

/** A short label above a value, in sentence case. */
export function Label({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <Txt variant="label" muted={!color} color={color} style={{ fontWeight: '600' }}>
      {children}
    </Txt>
  );
}

/** Pressed controls dim, as iOS controls do. No bounce. */
function usePressScale(_to = 1) {
  const dim = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ opacity: dim.value }));
  return {
    style,
    onPressIn: () => {
      dim.set(withTiming(motion.pressedOpacity, { duration: 80 }));
    },
    onPressOut: () => {
      dim.set(withTiming(1, { duration: 160 }));
    },
  };
}

/**
 * The start control: the only true circle and the only large use of the signal
 * colour outside a run. At least 88 points across, in the thumb's reach.
 */
export function StartButton({ label, onPress, size = 112, disabled }: { label: string; onPress: () => void; size?: number; disabled?: boolean }) {
  const { c, font } = useTheme();
  const press = usePressScale(0.94);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        onPress();
      }}>
      <Animated.View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: glass.pill,
            borderWidth: 1,
            borderColor: glass.pillEdge,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: disabled ? 0.4 : 1,
          },
          press.style,
        ]}>
        <Txt style={{ fontFamily: font.strong, fontSize: size * 0.17 }} color={c.onSignal}>
          {label}
        </Txt>
      </Animated.View>
    </Pressable>
  );
}

/** A rectangular button. `signal` is reserved for actions that start or continue a run. */
export function Button({
  label,
  onPress,
  kind = 'quiet',
  icon,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'signal' | 'solid' | 'quiet';
  icon?: SFSymbol;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { c, dark } = useTheme();
  const press = usePressScale();
  const bg = kind === 'signal' ? (dark ? glass.pill : glass.pillLight) : kind === 'solid' ? c.text : c.surfaceRaised;
  const fg = kind === 'signal' ? c.onSignal : kind === 'solid' ? c.background : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={style}>
      <Animated.View
        style={[
          {
            minHeight: 48,
            paddingHorizontal: space.lg,
            borderRadius: 24,
            borderCurve: 'continuous',
            backgroundColor: bg,
            borderWidth: kind === 'signal' ? 1 : 0,
            borderColor: glass.pillEdge,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: space.sm,
            opacity: disabled ? 0.4 : 1,
          },
          press.style,
        ]}>
        {icon ? <SymbolView name={icon} size={18} tintColor={fg} /> : null}
        <Txt variant="bodyStrong" color={fg}>
          {label}
        </Txt>
      </Animated.View>
    </Pressable>
  );
}

export function IconButton({ icon, onPress, label, color }: { icon: SFSymbol; onPress: () => void; label: string; color?: string }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={12}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <SymbolView name={icon} size={22} tintColor={color ?? c.text} />
    </Pressable>
  );
}

/** A toggle chip. Square-cornered, like everything except the start control. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={{
        minHeight: 38,
        paddingHorizontal: 14,
        borderRadius: 19,
        justifyContent: 'center',
        backgroundColor: selected ? c.signalFill : c.surfaceRaised,
      }}>
      <Txt variant="label" color={selected ? c.onSignal : c.text}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** A figure with its unit and label: the stat unit used across the app. */
export function Stat({ value, unit, label, size = 28, color }: { value: string; unit?: string; label: string; size?: number; color?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, direction: 'ltr' }}>
        <Figure size={size} color={color}>
          {value}
        </Figure>
        {unit ? (
          <Txt variant="label" color={color ?? c.muted}>
            {unit}
          </Txt>
        ) : null}
      </View>
      <Label color={color}>{label}</Label>
    </View>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.md }, style]}>{children}</View>;
}

export function Header({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginBottom: space.lg, minHeight: 44 }}>
      <Txt variant="title" style={{ fontSize: 32, lineHeight: 38, flexShrink: 1 }}>
        {title}
      </Txt>
      {right}
    </Row>
  );
}

/** Two or three choices side by side, one always selected. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { c, dark } = useTheme();
  return (
    <View style={{ flexDirection: 'row', padding: 3, gap: 3, borderRadius: 22, borderCurve: 'continuous', backgroundColor: c.surfaceRaised }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (on) return;
              Haptics.selectionAsync();
              onChange(o.value);
            }}
            style={{ flex: 1, minHeight: 40, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? (dark ? 'rgba(255,255,255,0.16)' : '#FFFFFF') : 'transparent' }}>
            <Txt variant="bodyStrong" color={on ? c.text : c.muted}>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
