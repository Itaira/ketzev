import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Block } from '@/design/components';
import { GlassCard, GlassChip, Press } from '@/design/glass';
import { TrackField } from '@/design/gfx/TrackField';
import { Figure, Txt, useTheme } from '@/design/theme';
import { ease, hero, overMap, radius, space, type as typeScale, zoneColor } from '@/design/tokens';
import type { Recipe, RecipeSlot } from '@/domain/types';
import { fuelFor, recipesFor, SOFT_LINE } from '@/fuel';
import { RECIPE_PHOTOS } from '@/fuel/photos';
import { keepRanges, makeT, type StringKey, type T } from '@/i18n';
import { useToday } from '@/state/selectors';
import { useApp } from '@/state/store';

const ALL_SLOTS: RecipeSlot[] = ['preRun', 'recovery', 'breakfast', 'restDay', 'quick'];
const SLOT_ICON: Record<RecipeSlot, SFSymbol> = {
  preRun: 'bolt.fill',
  recovery: 'moon.stars.fill',
  breakfast: 'sunrise.fill',
  restDay: 'leaf.fill',
  quick: 'timer',
};

/** "HH:MM" plus minutes, wrapped inside one day. */
function shift(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number);
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** A tip cut to its core: first sentence, no asides in brackets, stopped at the first comma. The full text is one tap away. */
function brief(line: string): string {
  const first = line.split(/(?<=[.!?])\s/)[0].replace(/\s*\([^)]*\)/g, '');
  const cut = first.split(/,\s/)[0];
  return cut.replace(/[.\s]+$/, '').trim();
}

/** "Snack: banana" → ["Snack", "banana"]; a tip with no label stays whole. */
function split(line: string): [string | null, string] {
  const i = line.indexOf(':');
  return i > 0 && i < 40 ? [line.slice(0, i), line.slice(i + 1).trim()] : [null, line];
}

export default function FuelScreen() {
  const { c, dark, lang } = useTheme();
  const t = makeT(lang);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const view = useToday();
  const profile = useApp((s) => s.profile);
  const saved = useApp((s) => s.savedRecipes);

  const session = view?.main && view.main.status !== 'skipped' ? view.main : null;
  const advice = useMemo(
    () => (view ? fuelFor({ today: session, tomorrow: view.tomorrow, profile, zones: view.zones, lang }) : null),
    [view, session, profile, lang],
  );
  const [slot, setSlot] = useState<RecipeSlot | null>(null);
  const [allTips, setAllTips] = useState(false);
  const tips = advice ? advice.lines.filter((l) => l !== SOFT_LINE.en && l !== SOFT_LINE.he) : [];
  const active = slot ?? advice?.slots[0] ?? 'preRun';
  const recipes = recipesFor(active, profile.foodPrefs, saved);
  const order = advice ? [...advice.slots, ...ALL_SLOTS.filter((s) => !advice.slots.includes(s))] : ALL_SLOTS;
  const runPlanned = !!session && session.status === 'planned' && session.template.totalKm > 0;
  const heroHeight = insets.top + (runPlanned ? 400 : 330);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <StatusBar style="light" />
      <Animated.ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}>
        {/* Pulling down shows more of the header band, not the page behind it. */}
        <View pointerEvents="none" style={{ position: 'absolute', top: -1600, height: 1600, left: 0, right: 0, backgroundColor: dark ? overMap.fallback.dark[0] : overMap.fallback.light[0] }} />
        <View style={{ minHeight: heroHeight, backgroundColor: hero.ink, borderBottomLeftRadius: radius.hero, borderBottomRightRadius: radius.hero, overflow: 'hidden' }}>
          <TrackField width={width} height={heroHeight} tint="#C2841C" energy={0} />
          <View style={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.md }}>
            <View style={{ alignSelf: 'flex-start' }}>
            <GlassChip>
              <Txt variant="label" color={hero.text} style={{ fontWeight: '600' }}>
                {t('fuelToday')}
              </Txt>
            </GlassChip>
            </View>
            {advice ? (
              <>
                <Txt color={hero.text} variant="title" style={{ fontSize: 36, lineHeight: 42, marginTop: space.lg }}>
                  {advice.title}
                </Txt>
                {runPlanned ? <Timeline start={profile.startTime} t={t} /> : null}
                {/* White glass in light mode, dark grey glass in dark mode, so the guidance always reads. */}
                <GlassCard style={{ gap: 10, borderRadius: 22 }}>
                  {tips.slice(0, allTips ? tips.length : 2).map((line, i) => {
                    const [label, rest] = split(allTips ? line : brief(line));
                    return (
                      <Animated.View key={line} entering={reduce ? undefined : FadeInDown.delay(120 + i * 50).duration(ease.enter)} style={{ flexDirection: 'row', gap: space.md }}>
                        <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 9, backgroundColor: zoneColor.tempo }} />
                        <Txt style={{ flex: 1 }}>
                          {label ? <Txt variant="bodyStrong">{`${label}: `}</Txt> : null}
                          {keepRanges(rest)}
                        </Txt>
                      </Animated.View>
                    );
                  })}
                  {tips.length > 2 || tips.some((l) => brief(l) !== l) ? (
                    <Press onPress={() => setAllTips((v) => !v)} haptic="none">
                      <Txt variant="label" color={c.signal} style={{ fontWeight: '600' }}>
                        {allTips ? t('less') : t('more')}
                      </Txt>
                    </Press>
                  ) : null}
                </GlassCard>
                <Txt variant="micro" color={hero.muted}>
                  {t('notMedical')}
                </Txt>
              </>
            ) : null}
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.lg }}>
          {order.map((s) => {
            const on = s === active;
            return (
              <Pressable
                key={s}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setSlot(s)}
                style={{ height: 40, paddingHorizontal: 14, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: on ? c.signalFill : c.surfaceRaised }}>
                <SymbolView name={SLOT_ICON[s]} size={15} tintColor={on ? c.onSignal : c.muted} />
                <Txt variant="label" color={on ? c.onSignal : c.text}>
                  {t(`slot_${s}` as StringKey)}
                </Txt>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
          {recipes.map((r, i) => (
            <RecipeCard key={`${active}-${r.id}`} recipe={r} index={i} width={width - space.lg * 2} t={t} />
          ))}
          <Pressable accessibilityRole="button" onPress={() => router.push('/coach')}>
            <Block style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <SymbolView name="text.bubble.fill" size={20} tintColor={c.signal} />
              <Txt variant="bodyStrong" style={{ flex: 1 }}>
                {t('moreIdeas')}
              </Txt>
              <SymbolView name="chevron.forward" size={12} tintColor={c.muted} />
            </Block>
          </Pressable>
        </View>
      </Animated.ScrollView>
    </View>
  );
}

/** The evening of a run, as a line of clock times: drink, snack, run, eat. */
function Timeline({ start, t }: { start: string; t: T }) {
  const steps: { time: string; icon: SFSymbol; label: string; hot?: boolean }[] = [
    { time: shift(start, -120), icon: 'drop.fill', label: '350–500 ml' },
    { time: shift(start, -60), icon: 'bolt.fill', label: t('slot_preRun') },
    { time: start, icon: 'figure.run', label: t('tabRun'), hot: true },
    { time: shift(start, 90), icon: 'fork.knife', label: t('slot_recovery') },
  ];
  return (
    <View style={{ marginVertical: space.sm }}>
      <View style={{ position: 'absolute', left: 18, right: 18, top: 18, height: 2, backgroundColor: hero.faint }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {steps.map((s) => (
          <View key={s.time} style={{ alignItems: 'center', gap: 6, width: 78 }}>
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: s.hot ? hero.cobalt : hero.inkSoft,
                borderWidth: 1,
                borderColor: s.hot ? hero.electric : hero.faint,
              }}>
              <SymbolView name={s.icon} size={16} tintColor={s.hot ? '#FFFFFF' : zoneColor.tempo} />
            </View>
            <Figure size={typeScale.body} color={hero.text}>
              {s.time}
            </Figure>
            <Txt variant="micro" color={hero.muted} center numberOfLines={2}>
              {s.label}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

function RecipeCard({ recipe, index, width, t }: { recipe: Recipe; index: number; width: number; t: T }) {
  const { c, lang } = useTheme();
  const reduce = useReducedMotion();
  const photo = RECIPE_PHOTOS[recipe.id];
  const height = Math.round(width * 0.62);
  return (
    <Animated.View entering={reduce ? undefined : FadeInDown.delay(index * 70).duration(ease.enter)}>
      <Pressable accessibilityRole="button" onPress={() => router.push(`/recipe/${recipe.id}`)}>
        <View style={{ height, borderRadius: radius.block, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: hero.inkSoft }}>
          {photo ? (
            <Image source={photo} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" transition={250} />
          ) : (
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
              <SymbolView name={SLOT_ICON[recipe.slot]} size={56} tintColor={hero.faint} />
            </View>
          )}
          <LinearGradient colors={['rgba(5,7,13,0)', 'rgba(5,7,13,0.15)', 'rgba(5,7,13,0.88)']} locations={[0, 0.45, 1]} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={{ flex: 1, padding: space.lg, justifyContent: 'space-between' }}>
            {/* A dark pill, not glass: glass washes out over a bright photo. */}
            <View
              style={{ alignSelf: 'flex-end', height: 34, borderRadius: 17, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(5,7,13,0.72)' }}>
              <SymbolView name="clock" size={13} tintColor={hero.text} />
              <Figure size={typeScale.label} weight="medium" color={hero.text}>
                {recipe.minutes}
              </Figure>
              <Txt variant="micro" color={hero.text}>
                {t('minShort')}
              </Txt>
            </View>
            <View style={{ gap: 4 }}>
              {recipe.fromCoach ? (
                <Txt variant="label" color={c.signal} style={{ fontWeight: '600' }}>
                  {t('fromCoach')}
                </Txt>
              ) : null}
              <Txt color={hero.text} variant="title">
                {recipe.title[lang]}
              </Txt>
              <Txt variant="label" color={hero.muted} numberOfLines={2}>
                {recipe.why[lang]}
              </Txt>
            </View>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}
