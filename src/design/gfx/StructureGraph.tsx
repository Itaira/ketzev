import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import type { Segment } from '@/domain/types';

import { ease, zoneColor, zoneHeight } from '../tokens';

function Bar({ seg, total, height, index, dim }: { seg: Segment; total: number; height: number; index: number; dim: boolean }) {
  const reduce = useReducedMotion();
  const grow = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    grow.set(reduce ? 1 : withDelay(120 + index * 55, withSpring(1, ease.roll)));
  }, [grow, index, reduce]);
  const h = Math.max(6, height * zoneHeight[seg.zone]);
  const style = useAnimatedStyle(() => ({ height: h * grow.get(), opacity: 0.35 + 0.65 * grow.get() }));
  const easy = seg.kind === 'jog' || seg.kind === 'warmup' || seg.kind === 'cooldown';
  return (
    <View style={{ flexGrow: seg.distanceM / total, flexBasis: 0, minWidth: 3, justifyContent: 'flex-end', height }}>
      <Animated.View
        style={[
          { borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: zoneColor[seg.zone], opacity: 1 },
          style,
          dim || easy ? { opacity: undefined } : null,
        ]}
      />
    </View>
  );
}

/**
 * A session drawn as its own shape: each stretch is a bar as wide as its
 * distance and as tall as its effort, in the effort colour. An easy run is one
 * low block; intervals are a skyline. Bars rise one after another.
 */
export function StructureGraph({ segments, height = 56, done }: { segments: Segment[]; height?: number; done?: boolean }) {
  const total = segments.reduce((sum, s) => sum + s.distanceM, 0);
  if (total <= 0) return null;
  // A run that is one long stretch is shown as its kilometres, one block each,
  // so the length of the run is something you can count at a glance.
  const blocks: Segment[] =
    segments.length <= 2
      ? segments.flatMap((seg) => {
          const full = Math.floor(seg.distanceM / 1000);
          const rest = seg.distanceM - full * 1000;
          const parts: Segment[] = Array.from({ length: full }, () => ({ ...seg, distanceM: 1000 }));
          if (rest >= 50) parts.push({ ...seg, distanceM: rest });
          return parts.length > 0 ? parts : [seg];
        })
      : segments;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 3, direction: 'ltr', opacity: done ? 0.5 : 1 }}>
      {blocks.map((seg, i) => (
        <Bar key={i} seg={seg} total={total} height={height} index={i} dim={!!done} />
      ))}
    </View>
  );
}
