import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { StyleProp, ViewStyle } from 'react-native';

const liquid = isLiquidGlassAvailable();

/**
 * Real system glass on iOS 26 (the same material as the tab bar), and a blur on
 * older systems. Used for controls that float over the hero or a map.
 */
export function Glass({
  children,
  style,
  interactive,
  tint,
}: {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  interactive?: boolean;
  tint?: string;
}) {
  if (liquid) {
    return (
      <GlassView style={style} glassEffectStyle="regular" isInteractive={interactive} tintColor={tint}>
        {children}
      </GlassView>
    );
  }
  return (
    <BlurView intensity={50} tint="dark" style={[{ overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.08)' }, style]}>
      {children}
    </BlurView>
  );
}
