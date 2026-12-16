import { Canvas, Circle, Path, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { Easing, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import type { RunPoint } from '@/domain/types';

/**
 * A run's route as a line drawing, with no map under it: the shape of where you
 * went. It draws itself from the start to the finish.
 */
export function RouteSketch({
  points,
  size,
  color,
  stroke = 3,
  delay = 0,
  animate = true,
}: {
  points: RunPoint[];
  size: number;
  color: string;
  stroke?: number;
  delay?: number;
  animate?: boolean;
}) {
  const reduce = useReducedMotion();
  const still = reduce || !animate;
  const geo = useMemo(() => {
    if (points.length < 2) return null;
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
    // Longitude shrinks with latitude; correct it so the shape is not stretched.
    const k = Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180));
    const w = Math.max(1e-6, (maxLon - minLon) * k);
    const h = Math.max(1e-6, maxLat - minLat);
    const pad = stroke + 4;
    const scale = (size - pad * 2) / Math.max(w, h);
    const ox = (size - w * scale) / 2;
    const oy = (size - h * scale) / 2;
    const step = Math.max(1, Math.floor(points.length / 240));
    const b = Skia.PathBuilder.Make();
    let first = { x: 0, y: 0 };
    let last = { x: 0, y: 0 };
    points.forEach((p, i) => {
      if (i % step !== 0 && i !== points.length - 1) return;
      const x = ox + (p.lon - minLon) * k * scale;
      const y = oy + (maxLat - p.lat) * scale;
      if (i === 0) {
        b.moveTo(x, y);
        first = { x, y };
      } else b.lineTo(x, y);
      last = { x, y };
    });
    return { path: b.build(), first, last };
  }, [points, size, stroke]);

  const drawn = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    drawn.set(still ? 1 : withDelay(delay, withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.cubic) })));
  }, [drawn, delay, still, points.length]);
  const end = useDerivedValue(() => drawn.get());
  const endDot = useDerivedValue(() => (drawn.get() > 0.98 ? 1 : 0));

  if (!geo) return <View style={{ width: size, height: size }} />;
  return (
    <View style={{ width: size, height: size, direction: 'ltr' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Canvas style={{ width: size, height: size }} pointerEvents="none">
        <Path path={geo.path} style="stroke" strokeWidth={stroke} strokeCap="round" strokeJoin="round" color={color} start={0} end={end} />
        <Circle cx={geo.first.x} cy={geo.first.y} r={stroke} color={color} opacity={0.5} />
        <Circle cx={geo.last.x} cy={geo.last.y} r={stroke + 1} color="#FFFFFF" opacity={endDot} />
      </Canvas>
    </View>
  );
}
