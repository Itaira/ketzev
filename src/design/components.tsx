import * as Haptics from 'expo-haptics';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import React from 'react';
import { Pressable, ScrollView, View, type ViewStyle, type StyleProp } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Figure, Txt, useTheme } from './theme';
import { motion, radius, space } from './tokens';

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

/** A squared surface. Separation is by tone, never by shadow. */
export function Block({ children, style, raised }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; raised?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={[{ backgroundColor: raised ? c.surfaceRaised : c.surface, borderRadius: radius.block, padding: space.lg }, style]}>
      {children}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[{ height: 1, backgroundColor: c.hairline }, style]} />;
}

/** Small capitals-free label above a value. */
export function Label({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <Txt variant="micro" muted={!color} color={color} style={{ textTransform: 'uppercase' }}>
      {children}
    </Txt>
  );
}

function usePressScale(to = 0.96) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return {
    style,
    onPressIn: () => {
      scale.set(withSpring(to, motion.spring));
    },
    onPressOut: () => {
      scale.set(withSpring(1, motion.spring));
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
            backgroundColor: c.signalFill,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: disabled ? 0.4 : 1,
          },
          press.style,
        ]}>
        <Txt style={{ fontFamily: font.heading, fontSize: size * 0.17, letterSpacing: 1 }} color={c.onSignal}>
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
  const { c } = useTheme();
  const press = usePressScale();
  const bg = kind === 'signal' ? c.signalFill : kind === 'solid' ? c.text : 'transparent';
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
            borderRadius: radius.control,
            backgroundColor: bg,
            borderWidth: kind === 'quiet' ? 1 : 0,
            borderColor: c.hairline,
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
        minHeight: 40,
        paddingHorizontal: space.md,
        borderRadius: radius.control,
        justifyContent: 'center',
        backgroundColor: selected ? c.text : 'transparent',
        borderWidth: 1,
        borderColor: selected ? c.text : c.hairline,
      }}>
      <Txt variant="label" color={selected ? c.background : c.text}>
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
      <Txt variant="label" muted style={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
        {title}
      </Txt>
      {right}
    </Row>
  );
}
