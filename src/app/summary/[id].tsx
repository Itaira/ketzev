import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Block, Button, Label, Row } from '@/design/components';
import { AreaChart } from '@/design/gfx/AreaChart';
import { RollingNumber } from '@/design/gfx/RollingNumber';
import { GlassCard, GlassChip, GlassCircle, MapBackdrop } from '@/design/glass';
import { Figure, Txt, useTheme } from '@/design/theme';
import { ease, hero, overMap, radius, space, type as typeScale, zoneColor } from '@/design/tokens';
import type { PaceZones, RunPoint, RunRecord, Zone } from '@/domain/types';
import { cap, fmtDate, fmtDistance, fmtDuration, fmtPace, makeT, type StringKey, type T } from '@/i18n';
import { advance, currentZones, recordRun } from '@/plan';
import { elevationProfile, elevationStats, kmStats, toRunRecord, type KmStat } from '@/run';
import { goHome } from '@/services/begin-run';
import { discardRun, getRecorder } from '@/services/tracker';
import { findSession } from '@/state/selectors';
import { actions, getState, useApp } from '@/state/store';
import { achievements, newlyEarned } from '@/stats';
import { loadPoints } from '@/storage/db';

/** The effort scale runs through the effort colours, cool to hot. */
const EFFORT_COLOR = [zoneColor.veryEasy, zoneColor.veryEasy, zoneColor.easy, zoneColor.easy, zoneColor.steady, zoneColor.steady, zoneColor.tempo, zoneColor.goal, zoneColor.fiveK, zoneColor.fiveK];

/** Which effort a pace belongs to, for colouring a split. */
function zoneOf(pace: number, zones: PaceZones | null): Zone {
  if (!zones) return 'easy';
  if (pace <= zones.fiveK.slow) return 'fiveK';
  if (pace <= zones.goal.slow) return 'goal';
  if (pace <= zones.tempo.slow) return 'tempo';
  if (pace <= zones.steady.slow) return 'steady';
  if (pace <= zones.easy.slow) return 'easy';
  return 'veryEasy';
}

function Rise({ index, children }: { index: number; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return <Animated.View entering={reduce ? undefined : FadeInDown.delay(200 + index * ease.stagger).duration(ease.enter)}>{children}</Animated.View>;
}

export default function SummaryScreen() {
  const { c, lang, font } = useTheme();
  const t = makeT(lang);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { id, sessionId } = useLocalSearchParams<{ id: string; sessionId?: string }>();
  const pending = id === 'pending';
  const saved = useApp((s) => s.runs.find((r) => r.id === id));
  const weightKg = useApp((s) => s.profile.weightKg);
  const plan = useApp((s) => s.plan);

  // A run that has just finished is built from the recorder and held until Save.
  const draft = useMemo<{ run: RunRecord; points: RunPoint[] } | null>(() => {
    if (!pending) return null;
    const rec = getRecorder();
    const found = findSession(getState().plan, sessionId || undefined);
    const run = toRunRecord(rec, { id: `run-${rec.startedAt}`, sessionId: found?.session.id, kind: found?.session.template.kind ?? 'free' });
    return { run, points: rec.points };
  }, [pending, sessionId]);

  const run = pending ? draft?.run : saved;
  const points = useMemo(() => (pending ? (draft?.points ?? []) : id ? loadPoints(id) : []), [pending, draft, id]);
  const zones = plan ? currentZones(plan) : null;

  const [effort, setEffort] = useState<number | null>(null);
  const [pain, setPain] = useState<boolean | null>(null);
  const [note, setNote] = useState('');

  if (!run) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top + space.md, paddingHorizontal: space.lg }}>
        <Button label={t('close')} onPress={() => router.back()} />
      </View>
    );
  }

  const km = run.distanceM / 1000;
  const kcal = Math.round(km * weightKg);
  const full = run.splits.filter((s) => !s.partialM);
  const paces = run.splits.map((s) => (s.partialM ? s.seconds / (s.partialM / 1000) : s.seconds));
  const slowest = Math.max(1, ...paces);
  const climb = elevationStats(points);
  const perKm = kmStats(run, points);
  const hasClimb = perKm.some((k) => k.ascentM !== null);
  const profile = elevationProfile(points, 80);

  const save = () => {
    const state = getState();
    const finished: RunRecord = { ...run, effort: effort ?? undefined, pain: pain ?? undefined, note: note.trim() || undefined };
    // What this run unlocks, worked out before it is stored.
    const runsAfter = [...state.runs.filter((r) => r.id !== finished.id), finished].filter((r) => r.kind !== 'strength');
    const planAfter = state.plan ? advance(recordRun(state.plan, finished, runsAfter), state.today, runsAfter) : null;
    const before = achievements(state.plan, state.runs.filter((r) => r.kind !== 'strength'));
    const unlocked = newlyEarned(before, achievements(planAfter, runsAfter));

    actions.saveRun(finished, points);
    discardRun();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (unlocked.length > 0) router.replace({ pathname: '/milestone', params: { ids: unlocked.map((a) => a.id).join(',') } });
    else goHome();
  };

  const discard = () => {
    Alert.alert(t('discardRun'), undefined, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('discardRun'),
        style: 'destructive',
        onPress: () => {
          discardRun();
          goHome();
        },
      },
    ]);
  };

  const heroHeight = 330 + insets.top;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <StatusBar style="light" />
      <Animated.ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + space.xxl }}>
        {/* The run's own route, on the map, behind the numbers. */}
        <MapBackdrop height={heroHeight + 140} route={points.length > 1 ? points : null} />
        <View style={{ minHeight: heroHeight, paddingTop: insets.top + space.sm, paddingHorizontal: 20, justifyContent: 'space-between' }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <GlassChip>
              <Txt variant="label" color={overMap.text} style={{ fontWeight: '600' }}>
                {`${cap(run.kind === 'free' ? t('freeRun') : t(run.kind as StringKey))} · ${fmtDate(run.date, lang)}`}
              </Txt>
            </GlassChip>
            {pending ? null : <GlassCircle icon="xmark" label={t('close')} onPress={() => router.back()} onMap />}
          </Row>

          <GlassCard onMap intensity={30} style={{ borderRadius: 30, padding: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, direction: 'ltr', alignSelf: 'flex-start' }}>
              <RollingNumber value={fmtDistance(run.distanceM)} size={96} color={overMap.text} />
              <Figure size={24} weight="medium" color={overMap.sub}>
                km
              </Figure>
            </View>
            <View style={{ flexDirection: 'row', gap: space.xl, marginTop: space.sm, direction: 'ltr' }}>
              <HeroStat value={fmtDuration(run.movingSeconds)} label={t('time')} />
              <HeroStat value={fmtPace(run.avgPaceSecPerKm)} label={t('avgPace')} />
              {run.timed ? <HeroStat value={fmtDuration(run.timed.seconds)} label={`${run.timed.distanceKm} km`} color={zoneColor.timed} /> : null}
              {climb ? <HeroStat value={`↑ ${climb.ascentM} m`} label={t('climb')} /> : <HeroStat value={String(kcal)} label="kcal" />}
            </View>
          </GlassCard>
        </View>

        <View style={{ paddingHorizontal: space.lg, marginTop: space.md, gap: space.md }}>
          {full.length >= 2 ? (
            <Rise index={1}>
              <Block style={{ gap: space.sm }}>
                <Label>{t('paceChart')}</Label>
                <AreaChart values={full.map((s) => s.seconds)} width={width - space.lg * 4 - 2} height={110} color={zoneColor.steady} invert delay={400} />
              </Block>
            </Rise>
          ) : null}

          {climb && profile.length > 1 ? (
            <Rise index={2}>
              <Block style={{ gap: space.md }}>
                <Label>{t('elevation')}</Label>
                <AreaChart values={profile.map((p) => p.altM)} width={width - space.lg * 4 - 2} height={120} color={zoneColor.easy} minSpan={20} delay={500} />
                <Row style={{ justifyContent: 'space-between', direction: 'ltr' }}>
                  <Figure size={typeScale.micro} weight="medium" color={c.muted}>
                    0 km
                  </Figure>
                  <Figure size={typeScale.micro} weight="medium" color={c.muted}>
                    {(run.distanceM / 1000).toFixed(2)} km
                  </Figure>
                </Row>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', direction: 'ltr' }}>
                  <ClimbStat value={`↑ ${climb.ascentM}`} label={t('climb')} />
                  <ClimbStat value={`↓ ${climb.descentM}`} label={t('descent')} />
                  <ClimbStat value={String(climb.maxM)} label={t('highest')} />
                  <ClimbStat value={String(climb.minM)} label={t('lowest')} />
                </View>
              </Block>
            </Rise>
          ) : null}

          {perKm.length > 0 ? (
            <Rise index={2}>
              <Block style={{ gap: space.md }}>
                <Label>{t('kmByKm')}</Label>
                {/* Column heads. Figures and bars read left to right in both languages. */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, direction: 'ltr' }}>
                  <Txt variant="micro" muted style={{ width: 34 }}>
                    KM
                  </Txt>
                  <Txt variant="micro" muted style={{ flex: 1 }}>
                    {t('pace')}
                  </Txt>
                  <Txt variant="micro" muted style={{ width: 52, textAlign: 'right' }}>
                    {t('vsAvg')}
                  </Txt>
                  {hasClimb ? (
                    <Txt variant="micro" muted style={{ width: 62, textAlign: 'right' }}>
                      ↑ ↓ m
                    </Txt>
                  ) : null}
                  <Txt variant="micro" muted style={{ width: 52, textAlign: 'right' }}>
                    {t('elapsed')}
                  </Txt>
                </View>
                {perKm.map((k, i) => (
                  <KmRow key={k.km} stat={k} slowest={slowest} color={zoneColor[zoneOf(k.paceSecPerKm, zones)]} index={i} showClimb={hasClimb} t={t} />
                ))}
              </Block>
            </Rise>
          ) : null}

          {pending ? (
            <Rise index={3}>
              <Block style={{ gap: space.md }}>
                <Txt variant="heading">{t('effortTitle')}</Txt>
                <View style={{ flexDirection: 'row', gap: 4, direction: 'ltr' }}>
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
                    const on = effort !== null && n <= effort;
                    return (
                      <Pressable
                        key={n}
                        accessibilityRole="button"
                        accessibilityLabel={String(n)}
                        onPress={() => {
                          Haptics.impactAsync(n >= 8 ? Haptics.ImpactFeedbackStyle.Heavy : n >= 5 ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
                          setEffort(n);
                        }}
                        style={{ flex: 1, height: 44 + n * 3, alignSelf: 'flex-end', borderRadius: 10, backgroundColor: on ? EFFORT_COLOR[n - 1] : c.surfaceRaised, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8 }}>
                        <Figure size={typeScale.label} weight="medium" color={on ? hero.ink : c.muted}>
                          {n}
                        </Figure>
                      </Pressable>
                    );
                  })}
                </View>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt variant="micro" muted>
                    {t('effortLow')}
                  </Txt>
                  <Txt variant="micro" muted>
                    {t('effortHigh')}
                  </Txt>
                </Row>
              </Block>

              <Block style={{ gap: space.md, marginTop: space.md }}>
                <Txt variant="heading">{t('painTitle')}</Txt>
                <Row>
                  <Button label={t('painNo')} kind={pain === false ? 'solid' : 'quiet'} onPress={() => setPain(false)} style={{ flex: 1 }} />
                  <Button label={t('painYes')} kind={pain === true ? 'solid' : 'quiet'} onPress={() => setPain(true)} style={{ flex: 1 }} />
                </Row>
                {pain ? <Txt muted>{t('painRule')}</Txt> : null}
                <TextInput
                  value={note}
                  onChangeText={setNote}
                  multiline
                  placeholder={t('noteTitle')}
                  placeholderTextColor={c.muted}
                  style={{ minHeight: 64, padding: space.md, borderRadius: radius.control, backgroundColor: c.surfaceRaised, color: c.text, fontFamily: font.regular, fontSize: typeScale.body, textAlign: lang === 'he' ? 'right' : 'left', textAlignVertical: 'top' }}
                />
              </Block>

              <Button label={t('saveRun')} kind="signal" onPress={save} style={{ marginTop: space.lg }} />
              <Button label={t('discardRun')} onPress={discard} style={{ marginTop: space.sm }} />
            </Rise>
          ) : (
            <>
              {run.effort ? (
                <Block style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: EFFORT_COLOR[run.effort - 1] }} />
                  <Txt style={{ flex: 1 }}>{t('effortTitle')}</Txt>
                  <Figure size={typeScale.heading}>{run.effort}/10</Figure>
                </Block>
              ) : null}
              {run.note ? (
                <Block>
                  <Txt>{run.note}</Txt>
                </Block>
              ) : null}
            </>
          )}
        </View>
      </Animated.ScrollView>
    </View>
  );
}

function HeroStat({ value, label, color }: { value: string; label: string; color?: string }) {
  return (
    <View>
      <Figure size={26} color={color ?? hero.text}>
        {value}
      </Figure>
      <Txt variant="micro" color={hero.muted} style={{ fontWeight: '600' }}>
        {label}
      </Txt>
    </View>
  );
}

function ClimbStat({ value, label }: { value: string; label: string }) {
  const { c } = useTheme();
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
        <Figure size={20}>{value}</Figure>
        <Figure size={typeScale.micro} weight="medium" color={c.muted}>
          m
        </Figure>
      </View>
      <Txt variant="micro" muted>
        {label}
      </Txt>
    </View>
  );
}

/** One kilometre: its pace as a bar and a figure, the gap to the run's average, the climb, and the time elapsed. */
function KmRow({ stat, slowest, color, index, showClimb, t }: { stat: KmStat; slowest: number; color: string; index: number; showClimb: boolean; t: T }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const grow = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    grow.set(reduce ? 1 : withDelay(500 + index * 60, withSpring(1, ease.roll)));
  }, [grow, index, reduce]);
  // A faster kilometre draws a longer bar.
  const k = Math.max(0.12, Math.min(1, slowest > 0 ? 1 - (stat.paceSecPerKm / slowest) * 0.55 : 0.5));
  const style = useAnimatedStyle(() => ({ width: `${k * grow.get() * 100}%` }));
  const d = stat.deltaVsAvgSec;
  const delta = d === 0 ? '0:00' : `${d < 0 ? '−' : '+'}${fmtPace(Math.abs(d))}`;
  const tag = stat.fastest ? t('fastestKm') : stat.slowest ? t('slowestKm') : null;
  return (
    <View style={{ gap: 3 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, direction: 'ltr' }}>
        <Figure size={typeScale.body} weight="medium" color={c.muted} style={{ width: 34 }}>
          {stat.partialM !== undefined ? (stat.partialM / 1000).toFixed(1) : stat.km}
        </Figure>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <View style={{ flex: 1, height: 12, borderRadius: 6, backgroundColor: c.surfaceRaised, overflow: 'hidden' }}>
            <Animated.View style={[{ height: 12, borderRadius: 6, backgroundColor: color }, style]} />
          </View>
          <Figure size={typeScale.body} color={stat.fastest ? c.signal : c.text} style={{ width: 46, textAlign: 'right' }}>
            {fmtPace(stat.paceSecPerKm)}
          </Figure>
        </View>
        <Figure size={typeScale.label} weight="medium" color={d < 0 ? c.signal : c.muted} style={{ width: 52, textAlign: 'right' }}>
          {delta}
        </Figure>
        {showClimb ? (
          <Figure size={typeScale.label} weight="medium" color={c.muted} style={{ width: 62, textAlign: 'right' }}>
            {`${stat.ascentM ?? 0} ${stat.descentM ?? 0}`}
          </Figure>
        ) : null}
        <Figure size={typeScale.label} weight="medium" color={c.muted} style={{ width: 52, textAlign: 'right' }}>
          {fmtDuration(stat.cumulativeSeconds)}
        </Figure>
      </View>
      {tag ? (
        <Txt variant="micro" color={stat.fastest ? c.signal : c.muted} style={{ marginStart: 34 + space.sm }}>
          {tag}
        </Txt>
      ) : null}
    </View>
  );
}
