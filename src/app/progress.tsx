import { router } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useEffect, useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { Block, Header, IconButton, Label, Row, Screen } from '@/design/components';
import { AreaChart } from '@/design/gfx/AreaChart';
import { JourneyPath, roadPoints } from '@/design/gfx/JourneyPath';
import { RollingNumber } from '@/design/gfx/RollingNumber';
import { Figure, Txt, useTheme } from '@/design/theme';
import { ease, hero, space, type as typeScale, zoneColor } from '@/design/tokens';
import { fmtDayMonth, fmtDuration, fmtGoal, fmtPace, makeT, type StringKey, type T } from '@/i18n';
import { useApp } from '@/state/store';
import { achievements, consistencyGrid, paceTrend, personalRecords, planSkyline, totals, weeklyDistances, type Achievement, type GridState, type Rec } from '@/stats';

function Rise({ index, children }: { index: number; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return <Animated.View entering={reduce ? undefined : FadeInDown.delay(index * ease.stagger).duration(ease.enter)}>{children}</Animated.View>;
}

export default function ProgressScreen() {
  const { c, lang } = useTheme();
  const t = makeT(lang);
  const { width } = useWindowDimensions();
  const plan = useApp((s) => s.plan);
  const runs = useApp((s) => s.runs);
  const today = useApp((s) => s.today);
  const inner = width - space.lg * 4 - 2;

  const data = useMemo(() => {
    const real = runs.filter((r) => r.kind !== 'strength');
    return {
      tot: totals(real),
      rec: personalRecords(real),
      weekly: weeklyDistances(real, plan, today, 12),
      trend: paceTrend(real),
      grid: plan ? consistencyGrid(plan, real, today, 12) : [],
      ach: achievements(plan, real),
      sky: plan ? planSkyline(plan, real, today) : [],
    };
  }, [plan, runs, today]);

  const currentIndex = Math.max(0, data.sky.findIndex((w) => w.state === 'current'));
  const earned = data.ach.filter((a) => a.earnedOn).length;

  return (
    <Screen bottomInset={space.xxl}>
      <Header title={t('progress')} right={<IconButton icon="xmark" label={t('close')} onPress={() => router.back()} />} />

      <Rise index={0}>
        <Row style={{ alignItems: 'flex-end', gap: space.sm, direction: 'ltr' }}>
          <RollingNumber value={data.tot.km.toFixed(1)} size={84} color={c.text} />
          <Figure size={typeScale.title} weight="medium" color={c.muted} style={{ marginBottom: 12 }}>
            km
          </Figure>
        </Row>
        <Txt muted>{`${t('totalKm')} · ${data.tot.runs} ${t('totalRuns').toLowerCase()} · ${fmtDuration(data.tot.seconds)}`}</Txt>
      </Rise>

      {plan ? (
        <Rise index={1}>
          <Block style={{ marginTop: space.lg, gap: space.sm }}>
            <Label>{t('journey')}</Label>
            <Txt variant="heading">{t('goalLine', { time: fmtGoal(plan.goal.targetSeconds) })}</Txt>
            <JourneyPath
              points={roadPoints(data.sky)}
              currentIndex={currentIndex}
              width={inner}
              height={150}
              color={c.signal}
              dim={c.hairline}
            />
          </Block>
        </Rise>
      ) : null}

      <Rise index={2}>
        <Txt variant="heading" style={{ marginTop: space.xl, marginBottom: space.md }}>
          {t('records')}
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          <RecordTile icon="arrow.up.right" label={t('recLongest')} rec={data.rec.longestRun} format={(v) => `${v.toFixed(2)} km`} color={zoneColor.easy} />
          <RecordTile icon="bolt.fill" label={t('recFastestKm')} rec={data.rec.fastestKm} format={(v) => `${fmtPace(v)} /km`} color={zoneColor.fiveK} />
          <RecordTile icon="stopwatch.fill" label={t('recBest5k')} rec={data.rec.best5k} format={(v) => fmtGoal(v)} color={zoneColor.tempo} />
          <RecordTile icon="flag.checkered" label={t('recBest10k')} rec={data.rec.best10k} format={(v) => fmtGoal(v)} color={zoneColor.goal} />
        </View>
      </Rise>

      <Rise index={3}>
        <Block style={{ marginTop: space.xl, gap: space.md }}>
          <Label>{t('last12Weeks')}</Label>
          <WeeklyBars weekly={data.weekly} />
        </Block>
      </Rise>

      <Rise index={4}>
        <Block style={{ marginTop: space.md, gap: space.md }}>
          <Label>{t('paceTrendTitle')}</Label>
          {data.trend.length >= 2 ? (
            <>
              <AreaChart values={data.trend.map((p) => p.secPerKm)} width={inner} height={120} color={zoneColor.steady} invert delay={300} />
              <Row style={{ justifyContent: 'space-between', direction: 'ltr' }}>
                <Figure size={typeScale.label} weight="medium" color={c.muted}>
                  {fmtPace(data.trend[0].secPerKm)} /km
                </Figure>
                <Figure size={typeScale.label} weight="medium" color={c.text}>
                  {fmtPace(data.trend[data.trend.length - 1].secPerKm)} /km
                </Figure>
              </Row>
            </>
          ) : (
            <Txt muted>{t('notEnoughData')}</Txt>
          )}
        </Block>
      </Rise>

      {data.grid.length > 0 ? (
        <Rise index={5}>
          <Block style={{ marginTop: space.md, gap: space.md }}>
            <Label>{t('consistency')}</Label>
            <View style={{ gap: 5, direction: 'ltr' }}>
              {data.grid.map((row, r) => (
                <View key={r} style={{ flexDirection: 'row', gap: 5 }}>
                  {row.map((d) => (
                    <View key={d.date} style={{ flex: 1, height: 14, borderRadius: 4, backgroundColor: gridColor(d.state, c.signalFill, c.hairline, c.surfaceRaised, c.warn) }} />
                  ))}
                </View>
              ))}
            </View>
          </Block>
        </Rise>
      ) : null}

      <Rise index={6}>
        <Row style={{ justifyContent: 'space-between', marginTop: space.xl, marginBottom: space.md }}>
          <Txt variant="heading">{t('milestones')}</Txt>
          <Figure size={typeScale.body} weight="medium" color={c.muted}>
            {earned}/{data.ach.length}
          </Figure>
        </Row>
        <View style={{ gap: space.sm }}>
          {data.ach.map((a, i) => (
            <AchievementRow key={a.id} a={a} t={t} index={i} lang={lang} />
          ))}
        </View>
      </Rise>
    </Screen>
  );
}

function gridColor(state: GridState, done: string, rest: string, future: string, missed: string): string {
  switch (state) {
    case 'done':
      return done;
    case 'optionalDone':
      return `${done}88`;
    case 'planned':
      return `${done}44`;
    case 'missed':
    case 'skipped':
      return `${missed}66`;
    case 'future':
      return future;
    default:
      return rest;
  }
}

function RecordTile({ icon, label, rec, format, color }: { icon: SFSymbol; label: string; rec: Rec | null; format: (v: number) => string; color: string }) {
  const { c, lang } = useTheme();
  return (
    <Block style={{ flexBasis: '47%', flexGrow: 1, gap: space.sm, padding: space.md }}>
      <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: `${color}26`, alignItems: 'center', justifyContent: 'center' }}>
        <SymbolView name={icon} size={16} tintColor={color} />
      </View>
      <Figure size={22} color={rec ? c.text : c.muted}>
        {rec ? format(rec.value) : '—'}
      </Figure>
      <Txt variant="micro" muted>
        {rec ? `${label} · ${fmtDayMonth(rec.date, lang)}` : label}
      </Txt>
    </Block>
  );
}

function WeekBar({ done, planned, max, current, index }: { done: number; planned: number | null; max: number; current: boolean; index: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const grow = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    grow.set(reduce ? 1 : withDelay(200 + index * 40, withSpring(1, ease.roll)));
  }, [grow, index, reduce]);
  const H = 96;
  const doneH = Math.max(done > 0 ? 4 : 0, (done / max) * H);
  const style = useAnimatedStyle(() => ({ height: doneH * grow.get() }));
  return (
    <View style={{ flex: 1, height: H, justifyContent: 'flex-end' }}>
      {planned ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: (planned / max) * H, borderRadius: 5, borderWidth: 1, borderColor: c.hairline, borderStyle: 'dashed' }} />
      ) : null}
      <Animated.View style={[{ borderRadius: 5, backgroundColor: current ? hero.electric : c.signalFill }, style]} />
    </View>
  );
}

function WeeklyBars({ weekly }: { weekly: { doneKm: number; plannedKm: number | null; isCurrent: boolean; start: string }[] }) {
  const { c } = useTheme();
  const max = Math.max(1, ...weekly.map((w) => Math.max(w.doneKm, w.plannedKm ?? 0)));
  const current = weekly[weekly.length - 1];
  return (
    <View style={{ direction: 'ltr' }}>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-end' }}>
        {weekly.map((w, i) => (
          <WeekBar key={w.start} done={w.doneKm} planned={w.plannedKm} max={max} current={w.isCurrent} index={i} />
        ))}
      </View>
      <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
        <Figure size={typeScale.micro} weight="medium" color={c.muted}>
          −11 wk
        </Figure>
        <Figure size={typeScale.micro} weight="medium" color={c.text}>
          {current ? `${current.doneKm.toFixed(1)} / ${current.plannedKm ?? 0} km` : ''}
        </Figure>
      </Row>
    </View>
  );
}

const GROUP_ICON: Record<Achievement['group'], SFSymbol> = {
  distance: 'point.topleft.down.to.point.bottomright.curvepath.fill',
  consistency: 'calendar.badge.checkmark',
  volume: 'sum',
  speed: 'bolt.fill',
};
const GROUP_COLOR: Record<Achievement['group'], string> = {
  distance: zoneColor.easy,
  consistency: zoneColor.steady,
  volume: zoneColor.tempo,
  speed: zoneColor.fiveK,
};

function AchievementRow({ a, t, index, lang }: { a: Achievement; t: T; index: number; lang: 'en' | 'he' }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const fill = useSharedValue(reduce ? a.progress : 0);
  useEffect(() => {
    fill.set(reduce ? a.progress : withDelay(300 + index * 30, withSpring(a.progress, ease.roll)));
  }, [a.progress, fill, index, reduce]);
  const bar = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, fill.get())) * 100}%` }));
  const color = GROUP_COLOR[a.group];
  const got = !!a.earnedOn;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, opacity: got ? 1 : 0.75 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: got ? color : c.surface, borderWidth: got ? 0 : 1, borderColor: c.hairline, alignItems: 'center', justifyContent: 'center' }}>
        <SymbolView name={got ? 'checkmark' : GROUP_ICON[a.group]} size={16} tintColor={got ? hero.ink : c.muted} />
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="bodyStrong">{t(`ach_${a.id}` as StringKey)}</Txt>
          <Txt variant="micro" muted>
            {got ? t('earned', { date: fmtDayMonth(a.earnedOn!, lang) }) : `${Math.round(a.progress * 100)}%`}
          </Txt>
        </Row>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: c.hairline, overflow: 'hidden', direction: 'ltr' }}>
          <Animated.View style={[{ height: 4, borderRadius: 2, backgroundColor: color }, bar]} />
        </View>
      </View>
    </View>
  );
}
