import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';

import { Txt, useTheme } from '../theme';
import { hero, motion } from '../tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The start control with a light that keeps breathing out of it. */
export function HeroStart({ label, onPress, size = 118 }: { label: string; onPress: () => void; size?: number }) {
  const { font } = useTheme();
  const reduce = useReducedMotion();
  const a = useSharedValue(0);
  const b = useSharedValue(0);
  const pressed = useSharedValue(1);
  useEffect(() => {
    if (reduce) return;
    a.set(withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) }), -1, false));
    b.set(withDelay(1200, withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) }), -1, false)));
  }, [a, b, reduce]);
  const ringA = useAnimatedStyle(() => ({ transform: [{ scale: 1 + a.get() * 0.7 }], opacity: (1 - a.get()) * 0.55 }));
  const ringB = useAnimatedStyle(() => ({ transform: [{ scale: 1 + b.get() * 0.7 }], opacity: (1 - b.get()) * 0.55 }));
  const body = useAnimatedStyle(() => ({ transform: [{ scale: pressed.get() }] }));
  const ring = { position: 'absolute' as const, width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: hero.electric };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[ring, ringA]} pointerEvents="none" />
      <Animated.View style={[ring, ringB]} pointerEvents="none" />
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPressIn={() => pressed.set(withSpring(0.93, motion.spring))}
        onPressOut={() => pressed.set(withSpring(1, motion.spring))}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          onPress();
        }}
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: hero.cobalt,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: hero.electric,
            shadowOpacity: 0.9,
            shadowRadius: 28,
            shadowOffset: { width: 0, height: 0 },
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.35)',
          },
          body,
        ]}>
        <Txt style={{ fontFamily: font.heading, fontSize: 20, letterSpacing: 1.5 }} color="#FFFFFF">
          {label}
        </Txt>
      </AnimatedPressable>
    </View>
  );
}
