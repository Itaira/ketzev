import { Canvas, Circle, LinearGradient, Path, Skia, vec } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { Easing, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { ease } from '../tokens';

/**
 * A line that draws itself over a soft fill. Used for pace over time and for
 * pace within a run. `invert` puts smaller values higher, which is how pace reads.
 */
export function AreaChart({
  values,
  width,
  height,
  color,
  invert,
  delay = 0,
  minSpan = 0,
}: {
  values: number[];
  width: number;
  height: number;
  color: string;
  invert?: boolean;
  delay?: number;
  /** The smallest value range the chart's height may stand for. */
  minSpan?: number;
}) {
  const reduce = useReducedMotion();
  const pad = 8;
  const geo = useMemo(() => {
    if (values.length < 2) return null;
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    const span = Math.max(hi - lo, minSpan) || 1;
    // When the range is widened, the data sits in the lower part, like ground under sky.
    const min = lo;
    const pts = values.map((v, i) => {
      const k = (v - min) / span;
      return { x: pad + (i / (values.length - 1)) * (width - pad * 2), y: pad + (invert ? k : 1 - k) * (height - pad * 2) };
    });
    const trace = (b: ReturnType<typeof Skia.PathBuilder.Make>) => {
      pts.forEach((p, i) => {
        if (i === 0) b.moveTo(p.x, p.y);
        else {
          const prev = pts[i - 1];
          const mx = (prev.x + p.x) / 2;
          b.cubicTo(mx, prev.y, mx, p.y, p.x, p.y);
        }
      });
      return b;
    };
    const line = trace(Skia.PathBuilder.Make()).build();
    const area = trace(Skia.PathBuilder.Make())
      .lineTo(pts[pts.length - 1].x, height)
      .lineTo(pts[0].x, height)
      .close()
      .build();
    return { line, area, last: pts[pts.length - 1] };
  }, [values, width, height, invert, minSpan]);

  const drawn = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    drawn.set(reduce ? 1 : withDelay(delay, withTiming(1, { duration: ease.draw, easing: Easing.out(Easing.cubic) })));
  }, [drawn, delay, reduce, values.length]);
  const end = useDerivedValue(() => drawn.get());
  const fillOpacity = useDerivedValue(() => drawn.get() * 0.9);
  const dotOpacity = useDerivedValue(() => (drawn.get() > 0.98 ? 1 : 0));

  if (!geo) return <View style={{ width, height }} />;
  return (
    <View style={{ width, height, direction: 'ltr' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Canvas style={{ width, height }} pointerEvents="none">
        <Path path={geo.area} opacity={fillOpacity}>
          <LinearGradient start={vec(0, 0)} end={vec(0, height)} colors={[`${color}55`, `${color}00`]} />
        </Path>
        <Path path={geo.line} style="stroke" strokeWidth={3} color={color} strokeCap="round" strokeJoin="round" start={0} end={end} />
        <Circle cx={geo.last.x} cy={geo.last.y} r={5} color={color} opacity={dotOpacity} />
      </Canvas>
    </View>
  );
}
