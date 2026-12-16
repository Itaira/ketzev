import { Canvas, Path, Skia, SweepGradient, vec } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { useDerivedValue, useReducedMotion, useSharedValue, withDelay, withTiming, Easing } from 'react-native-reanimated';

import { ease } from '../tokens';

/**
 * A progress ring that draws itself. `progress` runs 0–1. The stroke is a sweep
 * of two colours so the leading end is the bright one.
 */
export function Ring({
  size,
  stroke = 10,
  progress,
  track,
  from,
  to,
  delay = 0,
  children,
}: {
  size: number;
  stroke?: number;
  progress: number;
  track: string;
  from: string;
  to: string;
  delay?: number;
  children?: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const p = useSharedValue(reduce ? progress : 0);
  useEffect(() => {
    const clamped = Math.max(0, Math.min(1, progress));
    p.set(reduce ? clamped : withDelay(delay, withTiming(clamped, { duration: ease.draw, easing: Easing.out(Easing.cubic) })));
  }, [progress, delay, reduce, p]);

  const path = useMemo(() => {
    const r = (size - stroke) / 2;
    return Skia.PathBuilder.Make()
      .addArc({ x: stroke / 2, y: stroke / 2, width: r * 2, height: r * 2 }, -90, 359.99)
      .build();
  }, [size, stroke]);
  const end = useDerivedValue(() => p.get());
  const c = vec(size / 2, size / 2);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Canvas style={{ position: 'absolute', width: size, height: size }} pointerEvents="none">
        <Path path={path} style="stroke" strokeWidth={stroke} color={track} strokeCap="round" />
        <Path path={path} style="stroke" strokeWidth={stroke} strokeCap="round" start={0} end={end}>
          <SweepGradient c={c} colors={[from, to, from]} transform={[{ rotate: -Math.PI / 2 }]} origin={c} />
        </Path>
      </Canvas>
      {children}
    </View>
  );
}
