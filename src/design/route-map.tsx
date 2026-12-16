import { AppleMaps } from 'expo-maps';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import type { RunPoint } from '@/domain/types';

import { useTheme } from './theme';
import { radius } from './tokens';

/** The route of a run on a map. The map and all figures stay left to right in both languages. */
export function RouteMap({ points, style }: { points: RunPoint[]; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  if (points.length < 2) {
    return <View style={[{ height: 200, borderRadius: radius.block, backgroundColor: c.surface }, style]} />;
  }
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
  const span = Math.max(maxLat - minLat, (maxLon - minLon) * 0.8, 0.002);
  // Rough fit: each zoom level halves the visible span.
  const zoom = Math.max(11, Math.min(17, Math.log2(360 / span) - 1.2));
  // Thin the line so very long runs stay light to draw.
  const step = Math.max(1, Math.floor(points.length / 600));
  const coordinates = points.filter((_, i) => i % step === 0).map((p) => ({ latitude: p.lat, longitude: p.lon }));

  return (
    <View
      // The map is a picture here: touches pass through so the page scrolls over it.
      pointerEvents="none"
      style={[{ height: 240, borderRadius: radius.block, borderCurve: 'continuous', overflow: 'hidden', direction: 'ltr' }, style]}>
      <AppleMaps.View
        style={{ flex: 1 }}
        colorScheme={AppleMaps.MapColorScheme.DARK}
        cameraPosition={{ coordinates: { latitude: (minLat + maxLat) / 2, longitude: (minLon + maxLon) / 2 }, zoom }}
        polylines={[{ id: 'route', coordinates, color: '#6C8FFF', width: 6 }]}
        properties={{ pointsOfInterest: { including: [] } }}
        uiSettings={{ compassEnabled: false, myLocationButtonEnabled: false, scaleBarEnabled: false, togglePitchEnabled: false }}
      />
    </View>
  );
}
