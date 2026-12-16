import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../theme';
import { overMap } from '../tokens';

/**
 * The header band of screens that have no map of their own (Fuel, Coach, the
 * summary, strength, onboarding, milestones). Third pass: it matches the map
 * band on Today — charcoal in light mode, navy in dark — with faint street lines
 * and a soft wash of the session's effort colour. Still: no moving light.
 * The name is kept so the screens did not have to change.
 */
export function TrackField({
  width,
  height,
  tint,
  energy = 0.5,
  style,
}: {
  width: number;
  height: number;
  tint?: string;
  energy?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { dark } = useTheme();
  const [from, to] = dark ? overMap.fallback.dark : overMap.fallback.light;
  const line = dark ? 'rgba(140,165,255,0.10)' : 'rgba(255,255,255,0.07)';
  // A few streets at slight angles, scaled to the band.
  const w = width;
  const h = height;
  const streets = [
    `M0 ${h * 0.18} L${w} ${h * 0.14}`,
    `M0 ${h * 0.46} L${w} ${h * 0.41}`,
    `M0 ${h * 0.74} L${w} ${h * 0.7}`,
    `M${w * 0.22} 0 L${w * 0.26} ${h}`,
    `M${w * 0.58} 0 L${w * 0.6} ${h}`,
    `M${w * 0.86} 0 L${w * 0.84} ${h}`,
  ];
  const alpha = Math.round(Math.min(0.5, 0.18 + energy * 0.3) * 255)
    .toString(16)
    .padStart(2, '0');
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { width, height, overflow: 'hidden', direction: 'ltr' }, style]}>
      <LinearGradient colors={[from, to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {tint ? <LinearGradient colors={[`${tint}${alpha}`, `${tint}00`]} start={{ x: 1, y: 0 }} end={{ x: 0.2, y: 0.9 }} style={StyleSheet.absoluteFill} /> : null}
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        {streets.map((d, i) => (
          <Path key={d} d={d} stroke={line} strokeWidth={i % 3 === 0 ? 9 : 4} strokeLinecap="round" />
        ))}
      </Svg>
    </View>
  );
}
