import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useEffect } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Ring } from '@/design/gfx/Ring';
import { TrackField } from '@/design/gfx/TrackField';
import { Txt, useTheme } from '@/design/theme';
import { hero, space, zoneColor } from '@/design/tokens';
import { makeT, type StringKey } from '@/i18n';
import { goHome } from '@/services/begin-run';

/**
 * The moment a milestone is reached: the track lights up gold, a ring closes,
 * and the phone taps three times. One screen, then back to the plan.
 */
export default function MilestoneScreen() {
  const { lang, font } = useTheme();
  const t = makeT(lang);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const { ids } = useLocalSearchParams<{ ids?: string }>();
  const list = (ids ?? '').split(',').filter(Boolean);

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const a = setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 350);
    const b = setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 600);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: hero.ink }}>
      <StatusBar style="light" />
      <TrackField width={width} height={height} tint={zoneColor.timed} energy={1} />
      <View style={{ flex: 1, paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl, paddingHorizontal: space.xl, justifyContent: 'space-between' }}>
        <Txt variant="micro" color={hero.muted} center style={{ fontWeight: '600' }}>
          {t('unlocked')}
        </Txt>

        <View style={{ alignItems: 'center', gap: space.xl }}>
          <Animated.View entering={reduce ? undefined : ZoomIn.duration(520).springify().damping(12)}>
            <Ring size={220} stroke={12} progress={1} track={hero.faint} from={zoneColor.timed} to="#FFFFFF" delay={150}>
              <SymbolView name="flag.checkered" size={84} tintColor={zoneColor.timed} />
            </Ring>
          </Animated.View>
          <View style={{ gap: space.sm, alignItems: 'center' }}>
            {list.map((id, i) => (
              <Animated.View key={id} entering={reduce ? undefined : FadeInDown.delay(500 + i * 160).duration(420)}>
                <Txt center color={hero.text} style={{ fontFamily: font.heading, fontSize: 34, lineHeight: 40 }}>
                  {t(`ach_${id}` as StringKey)}
                </Txt>
              </Animated.View>
            ))}
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={goHome}
          style={{ height: 60, borderRadius: 30, backgroundColor: hero.text, alignItems: 'center', justifyContent: 'center' }}>
          <Txt variant="bodyStrong" color={hero.ink}>
            {t('continue')}
          </Txt>
        </Pressable>
      </View>
    </View>
  );
}
