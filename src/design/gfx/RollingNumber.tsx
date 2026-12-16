import { useEffect } from 'react';
import { Text, View, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { ease, figureFont } from '../tokens';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

function Digit({ digit, size, color, weight, index }: { digit: number; size: number; color: string; weight: 'heavy' | 'medium'; index: number }) {
  const reduce = useReducedMotion();
  const height = Math.round(size * 1.04);
  const y = useSharedValue(reduce ? -digit * height : 0);
  useEffect(() => {
    const to = -digit * height;
    y.set(reduce ? to : withDelay(index * 45, withSpring(to, ease.roll)));
  }, [digit, height, index, reduce, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const text: TextStyle = { fontFamily: figureFont[weight], fontSize: size, lineHeight: height, height, color, textAlign: 'center', fontVariant: ['tabular-nums'] };
  return (
    <View style={{ height, overflow: 'hidden' }}>
      <Animated.View style={style}>
        {DIGITS.map((d) => (
          <Text key={d} allowFontScaling={false} style={text}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

/**
 * A figure whose digits roll into place like a counter. Always Archivo, always
 * left to right. Anything that is not a digit (":", ".", "–") stands still.
 */
export function RollingNumber({
  value,
  size,
  color,
  weight = 'heavy',
}: {
  value: string;
  size: number;
  color: string;
  weight?: 'heavy' | 'medium';
}) {
  const height = Math.round(size * 1.04);
  return (
    <View
      accessible
      accessibilityLabel={value}
      style={{ flexDirection: 'row', direction: 'ltr', alignItems: 'flex-end' }}>
      {value.split('').map((ch, i) =>
        ch >= '0' && ch <= '9' ? (
          // Keyed by position from the right so the units digit keeps its column when a digit is added.
          <Digit key={`d${value.length - i}`} digit={Number(ch)} size={size} color={color} weight={weight} index={i} />
        ) : (
          <Text
            key={`s${value.length - i}`}
            allowFontScaling={false}
            style={{ fontFamily: figureFont[weight], fontSize: size, lineHeight: height, height, color }}>
            {ch}
          </Text>
        ),
      )}
    </View>
  );
}
