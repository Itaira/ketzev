import { router } from 'expo-router';
import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Chip, Row, Segmented } from '@/design/components';
import { TrackField } from '@/design/gfx/TrackField';
import { Figure, ThemeProvider, Txt, useTheme } from '@/design/theme';
import { hero, motion, space, type as typeScale } from '@/design/tokens';
import type { Feel, FoodTag } from '@/domain/types';
import { fmtDate, fmtPaceRange, makeT, type StringKey } from '@/i18n';
import { addDays, startingPrediction, zonesFromPrediction } from '@/plan';
import { applyLanguage } from '@/services/language';
import { actions, useApp } from '@/state/store';

const FEELS: { value: Feel; key: StringKey }[] = [
  { value: 'hard', key: 'obFeelHard' },
  { value: 'moderate', key: 'obFeelModerate' },
  { value: 'comfortable', key: 'obFeelComfortable' },
];
const TAGS: FoodTag[] = ['vegetarian', 'vegan', 'dairyFree', 'glutenFree'];

/** One question per screen, with the step count always visible. */
/** Onboarding sits on the track at night in both themes. */
export default function Onboarding() {
  const { lang } = useTheme();
  const { width, height } = useWindowDimensions();
  return (
    <ThemeProvider lang={lang} force="dark">
      <View style={{ flex: 1, backgroundColor: hero.ink }}>
        <StatusBar style="light" />
        <TrackField width={width} height={height} tint={hero.cobalt} energy={0.7} />
        <OnboardingSteps />
      </View>
    </ThemeProvider>
  );
}

function OnboardingSteps() {
  const { c, lang } = useTheme();
  const t = makeT(lang);
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const today = useApp((s) => s.today);
  const goal = useApp((s) => s.goal);
  const [step, setStep] = useState(0);
  const [feel, setFeel] = useState<Feel>('moderate');
  const [prefs, setPrefs] = useState<FoodTag[]>([]);

  const dow = new Date(`${today}T12:00:00`).getDay();
  const thisSunday = addDays(today, -dow);
  const nextSunday = addDays(thisSunday, 7);
  const [startDate, setStartDate] = useState(dow === 0 ? thisSunday : nextSunday);
  const zones = zonesFromPrediction(startingPrediction(feel), goal);

  const finish = () => {
    actions.completeOnboarding({ feel, startDate, foodPrefs: prefs });
    router.replace('/');
  };

  const pages = [
    <View key="a" style={{ gap: space.lg }}>
      <Segmented
        options={[
          { value: 'en', label: 'English' },
          { value: 'he', label: 'עברית' },
        ]}
        value={lang}
        onChange={(v) => applyLanguage(v)}
      />
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.md, direction: 'ltr' }}>
        <Figure size={typeScale.hero}>2</Figure>
        <Figure size={typeScale.display} color={c.muted}>
          →
        </Figure>
        <Figure size={typeScale.hero} color={c.signal}>
          10
        </Figure>
        <Figure size={typeScale.title} weight="medium" color={c.muted}>
          km
        </Figure>
      </View>
      <Txt variant="title">{t('obTitle1')}</Txt>
      <Txt muted>{t('obBody1')}</Txt>
      <Txt variant="label" muted>
        {t('obDisclaimer')}
      </Txt>
    </View>,

    <View key="b" style={{ gap: space.lg }}>
      <Txt variant="title">{t('obTitle2')}</Txt>
      <Txt muted>{t('obBody2')}</Txt>
      <View style={{ gap: space.sm }}>
        {FEELS.map((f) => (
          <Button key={f.value} label={t(f.key)} kind={feel === f.value ? 'solid' : 'quiet'} onPress={() => setFeel(f.value)} />
        ))}
      </View>
      <View style={{ gap: 4 }}>
        <Txt variant="label" muted>
          {t('zone_easy')}
        </Txt>
        <Figure size={typeScale.display}>{fmtPaceRange(zones.easy)}</Figure>
        <Txt variant="label" muted>
          {`/km · ${t('feel_easy')}`}
        </Txt>
      </View>
    </View>,

    <View key="c" style={{ gap: space.lg }}>
      <Txt variant="title">{t('obTitle3')}</Txt>
      <Txt muted>{t('obBody3')}</Txt>
      <View style={{ gap: space.sm }}>
        <Button
          label={t('obStartThis', { date: fmtDate(thisSunday, lang) })}
          kind={startDate === thisSunday ? 'solid' : 'quiet'}
          onPress={() => setStartDate(thisSunday)}
        />
        <Button
          label={t('obStartNext', { date: fmtDate(nextSunday, lang) })}
          kind={startDate === nextSunday ? 'solid' : 'quiet'}
          onPress={() => setStartDate(nextSunday)}
        />
      </View>
    </View>,

    <View key="d" style={{ gap: space.lg }}>
      <Txt variant="title">{t('obTitle4')}</Txt>
      <Txt muted>{t('obBody4')}</Txt>
      <Row style={{ flexWrap: 'wrap' }}>
        {TAGS.map((tag) => {
          const on = prefs.includes(tag);
          return (
            <Chip
              key={tag}
              label={t(`tag_${tag}` as StringKey)}
              selected={on}
              onPress={() => setPrefs(on ? prefs.filter((x) => x !== tag) : [...prefs, tag])}
            />
          );
        })}
      </Row>
    </View>,
  ];
  const last = step === pages.length - 1;

  return (
    <View
      style={{
        flex: 1,
        paddingTop: insets.top + space.xl,
        paddingBottom: insets.bottom + space.xl,
        paddingHorizontal: space.xl,
      }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {pages.map((_, i) => (
          <View key={i} style={{ flex: 1, height: 3, backgroundColor: i <= step ? c.text : c.hairline }} />
        ))}
      </View>

      <Animated.View key={step} entering={reduce ? undefined : FadeInDown.duration(motion.base)} style={{ flex: 1, justifyContent: 'center' }}>
        {pages[step]}
      </Animated.View>

      <Row>
        {step > 0 ? <Button label={t('back')} onPress={() => setStep(step - 1)} style={{ flex: 1 }} /> : null}
        <Button
          label={last ? t('obBegin') : t('continue')}
          kind={last ? 'signal' : 'solid'}
          onPress={() => (last ? finish() : setStep(step + 1))}
          style={{ flex: 2 }}
        />
      </Row>
    </View>
  );
}
