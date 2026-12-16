import { Canvas, Circle, Group, LinearGradient, Path, Skia, vec } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { Easing, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

import { ease, hero } from '../tokens';

export interface JourneyPoint {
  /** Long-run distance planned for the week, km. */
  km: number;
  milestone?: 'first5k' | 'first10k' | 'goal';
}

/**
 * Turns the plan's weeks into the road: the longest run reached so far at each
 * week, starting from the 2 km the runner can already do. It only ever climbs,
 * so a lighter week is a level stretch and not a setback.
 */
export function roadPoints(weeks: { longKm: number; milestone?: JourneyPoint['milestone'] }[]): JourneyPoint[] {
  let best = 2;
  return weeks.map((w) => {
    best = Math.max(best, w.longKm);
    return { km: best, milestone: w.milestone };
  });
}

/**
 * The road from 2 km to 10 km as one line: every week's long run, with the part
 * already run drawn bright and the rest waiting. The line draws itself, and the
 * point where the runner stands today breathes.
 */
export function JourneyPath({
  points,
  currentIndex,
  width,
  height,
  color,
  dim,
}: {
  points: JourneyPoint[];
  /** Index of the current week. Everything before it counts as covered. */
  currentIndex: number;
  width: number;
  height: number;
  color: string;
  dim: string;
}) {
  const reduce = useReducedMotion();
  const pad = 10;
  const geo = useMemo(() => {
    const n = Math.max(2, points.length);
    const max = Math.max(10, ...points.map((p) => p.km));
    const min = 1.5;
    const xy = points.map((p, i) => ({
      x: pad + (i / (n - 1)) * (width - pad * 2),
      y: height - pad - ((p.km - min) / (max - min)) * (height - pad * 2),
    }));
    const b = Skia.PathBuilder.Make();
    xy.forEach((pt, i) => {
      if (i === 0) b.moveTo(pt.x, pt.y);
      else {
        const prev = xy[i - 1];
        const mx = (prev.x + pt.x) / 2;
        b.cubicTo(mx, prev.y, mx, pt.y, pt.x, pt.y);
      }
    });
    const line = b.build();
    const fill = Skia.PathBuilder.Make();
    xy.forEach((pt, i) => {
      if (i === 0) fill.moveTo(pt.x, pt.y);
      else {
        const prev = xy[i - 1];
        const mx = (prev.x + pt.x) / 2;
        fill.cubicTo(mx, prev.y, mx, pt.y, pt.x, pt.y);
      }
    });
    if (xy.length > 0) {
      fill.lineTo(xy[xy.length - 1].x, height).lineTo(xy[0].x, height).close();
    }
    return { xy, line, area: fill.build() };
  }, [points, width, height]);

  const here = geo.xy[Math.max(0, Math.min(geo.xy.length - 1, currentIndex))] ?? { x: pad, y: height - pad };
  const fraction = points.length > 1 ? Math.max(0, Math.min(1, currentIndex / (points.length - 1))) : 0;

  const drawn = useSharedValue(reduce ? 1 : 0);
  const pulse = useSharedValue(0);
  useEffect(() => {
    drawn.set(reduce ? 1 : withDelay(250, withTiming(1, { duration: ease.draw + 300, easing: Easing.out(Easing.cubic) })));
    if (!reduce) pulse.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false));
  }, [drawn, pulse, reduce]);

  const endAll = useDerivedValue(() => drawn.get());
  const endDone = useDerivedValue(() => Math.min(fraction, drawn.get()));
  const haloR = useDerivedValue(() => 6 + pulse.get() * 14);
  const haloOpacity = useDerivedValue(() => (1 - pulse.get()) * 0.5 * (drawn.get() >= fraction ? 1 : 0));
  const dotOpacity = useDerivedValue(() => (drawn.get() >= fraction ? 1 : 0));

  return (
    <View style={{ width, height, direction: 'ltr' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Canvas style={{ width, height }} pointerEvents="none">
        <Path path={geo.area} opacity={0.5}>
          <LinearGradient start={vec(0, 0)} end={vec(0, height)} colors={[`${color}33`, `${color}00`]} />
        </Path>
        <Path path={geo.line} style="stroke" strokeWidth={2} color={dim} strokeCap="round" start={0} end={endAll} />
        <Path path={geo.line} style="stroke" strokeWidth={3.5} color={color} strokeCap="round" start={0} end={endDone} />
        {geo.xy.map((pt, i) =>
          points[i]?.milestone ? (
            <Group key={i}>
              <Circle cx={pt.x} cy={pt.y} r={5} color={hero.ink} />
              <Circle cx={pt.x} cy={pt.y} r={5} style="stroke" strokeWidth={2} color={i <= currentIndex ? color : dim} />
            </Group>
          ) : null,
        )}
        <Circle cx={here.x} cy={here.y} r={haloR} color={color} opacity={haloOpacity} />
        <Circle cx={here.x} cy={here.y} r={6} color="#FFFFFF" opacity={dotOpacity} />
      </Canvas>
    </View>
  );
}
