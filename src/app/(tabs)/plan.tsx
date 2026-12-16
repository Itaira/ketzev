import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeInDown, FadeInLeft, FadeInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RollingNumber } from '@/design/gfx/RollingNumber';
import { StructureGraph } from '@/design/gfx/StructureGraph';
import { Figure, Txt, useTheme } from '@/design/theme';
import { phaseColor, radius, space, type as typeScale, zoneColor } from '@/design/tokens';
import type { PaceZones, RunRecord, ScheduledSession, ScheduledWeek } from '@/domain/types';
import { cap, describeSession, fmtDayMonth, fmtDuration, fmtKm, fmtPaceRange, fmtWeekday, ltr, makeT, parseDate, type StringKey, type T } from '@/i18n';
import { addDays, currentZones } from '@/plan';
import { useApp } from '@/state/store';
import { planSkyline, weekSummary, type SkylineWeek } from '@/stats';

/**
 * The plan as a timetable. The whole 34 weeks sit on top as a skyline you can
 * scrub; below it one week at a time, seven rows, swiped left and right.
 */
export default function PlanScreen() {
  const { c, lang } = useTheme();
  const t = makeT(lang);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const plan = useApp((s) => s.plan);
  const runs = useApp((s) => s.runs);
  const today = useApp((s) => s.today);

  const skyline = useMemo(() => (plan ? planSkyline(plan, runs, today) : []), [plan, runs, today]);
  const currentIndex = Math.max(0, skyline.findIndex((w) => w.state === 'current'));
  const [index, setIndex] = useState(currentIndex);
  const [dir, setDir] = useState(1);
  const count = plan?.weeks.length ?? 1;
  const reduce = useReducedMotion();
  const swipe = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-24, 24],
    failOffsetY: [-14, 14],
    onDeactivate: (e) => {
      if (e.canceled) return;
      const next = e.translationX < -60 || e.velocityX < -500 ? 1 : e.translationX > 60 || e.velocityX > 500 ? -1 : 0;
      if (next === 0) return;
      // Functional updates: the gesture may hold an older render's closure.
      setIndex((i) => {
        const to = Math.max(0, Math.min(count - 1, i + next));
        if (to !== i) Haptics.selectionAsync();
        return to;
      });
      setDir(next);
    },
  });

  if (!plan) return <View style={{ flex: 1, backgroundColor: c.background }} />;
  const zones = currentZones(plan);
  const week = plan.weeks[Math.min(index, plan.weeks.length - 1)];
  const sum = weekSummary(week, runs);

  const jump = (i: number) => {
    const clamped = Math.max(0, Math.min(plan.weeks.length - 1, i));
    if (clamped === index) return;
    setDir(clamped > index ? 1 : -1);
    setIndex(clamped);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top + space.sm }}>
      <View style={{ paddingHorizontal: space.lg, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt variant="micro" color={phaseColor[week.template.phase]} style={{ fontWeight: '600' }}>
            {`${t(`phase${week.template.phase}` as StringKey)}${week.template.lighter ? ` · ${t('lighterWeek')}` : week.template.taper ? ` · ${t('taperWeek')}` : ''}`}
          </Txt>
          {index !== currentIndex ? (
            <Pressable accessibilityRole="button" onPress={() => jump(currentIndex)} hitSlop={10}>
              <Txt variant="label" color={c.signal}>
                {t('jumpToday')}
              </Txt>
            </Pressable>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
          <Txt variant="title">{t('weekN', { n: '' }).trim()}</Txt>
          <RollingNumber value={String(week.index + 1)} size={typeScale.title} color={c.text} />
          <Txt variant="label" muted>
            {`/ ${plan.weeks.length} · ${t('weekRange', { from: fmtDayMonth(week.startDate, lang), to: fmtDayMonth(addDays(week.startDate, 6), lang) })}`}
          </Txt>
        </View>
      </View>

      <Skyline weeks={skyline} selected={index} onSelect={jump} width={width - space.lg * 2} />

      <View style={{ flexDirection: 'row', paddingHorizontal: space.lg, gap: space.xl, marginBottom: space.md }}>
        <HeaderStat label={t('planned')} value={fmtKm(Math.round(sum.plannedKm * 10) / 10)} unit="km" />
        <HeaderStat label={t('doneLabel')} value={sum.doneKm.toFixed(1)} unit="km" color={sum.doneKm > 0 ? c.signal : undefined} />
        <HeaderStat label={t('longRunLabel')} value={fmtKm(week.template.long.totalKm)} unit="km" />
        <HeaderStat label={t('consistency')} value={`${sum.sessionsDone}/${sum.sessionsPlanned}`} />
      </View>

      {/* One week at a time. Swipe left for the next week, right for the one before, in both
          languages, like the skyline above: a week never changes sides, and the bar you touch
          is the week you get. (A paging list mirrors itself under Hebrew on iOS, which is
          what put the wrong week on screen.) */}
      <GestureDetector gesture={swipe}>
        <View style={{ flex: 1, overflow: 'hidden' }}>
          <Animated.View key={week.index} entering={reduce ? undefined : (dir > 0 ? FadeInRight : FadeInLeft).duration(240)} style={{ flex: 1 }}>
            <WeekPage week={week} width={width} today={today} zones={zones} runs={runs} t={t} active bottom={insets.bottom + 100} />
          </Animated.View>
        </View>
      </GestureDetector>
    </View>
  );
}

function HeaderStat({ label, value, unit, color }: { label: string; value: string; unit?: string; color?: string }) {
  const { c } = useTheme();
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3, direction: 'ltr' }}>
        <Figure size={20} color={color ?? c.text}>
          {value}
        </Figure>
        {unit ? (
          <Figure size={typeScale.micro} weight="medium" color={c.muted}>
            {unit}
          </Figure>
        ) : null}
      </View>
      <Txt variant="micro" muted>
        {label}
      </Txt>
    </View>
  );
}

// ───────────────────────── Skyline ─────────────────────────

function SkyBar({ w, max, selected, height, index }: { w: SkylineWeek; max: number; selected: boolean; height: number; index: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const grow = useSharedValue(reduce ? 1 : 0);
  const lift = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    grow.set(reduce ? 1 : withDelay(index * 14, withTiming(1, { duration: 420 })));
  }, [grow, index, reduce]);
  useEffect(() => {
    lift.set(withTiming(selected ? 1 : 0, { duration: 200 }));
  }, [lift, selected]);
  const h = Math.max(4, (w.plannedKm / max) * (height - 14));
  const done = w.plannedKm > 0 ? Math.min(1, w.doneKm / w.plannedKm) : 0;
  const color = phaseColor[w.phase as 1 | 2 | 3 | 4 | 5] ?? c.muted;
  const style = useAnimatedStyle(() => ({ height: h * grow.get(), transform: [{ scaleX: 1 + lift.get() * 0.5 }] }));
  return (
    <View style={{ flex: 1, height, justifyContent: 'flex-end', alignItems: 'center' }}>
      {w.milestone ? <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: color, marginBottom: 3 }} /> : null}
      <Animated.View
        style={[
          {
            width: '72%',
            borderRadius: 2.5,
            overflow: 'hidden',
            backgroundColor: w.state === 'future' ? `${color}40` : `${color}55`,
            opacity: w.lighter && w.state === 'future' ? 0.7 : 1,
            borderWidth: selected ? 1 : 0,
            borderColor: c.text,
          },
          style,
        ]}>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${(w.state === 'future' ? 0 : done) * 100}%`, backgroundColor: color }} />
        {w.state === 'current' ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 2, backgroundColor: c.text }} /> : null}
      </Animated.View>
    </View>
  );
}

/**
 * Every week of the plan as a bar: height is distance, colour is phase, fill is what has been run. Drag across it to travel.
 * The finger is read from the screen edge (pageX), because locationX is relative to whichever bar is touched.
 */
function Skyline({ weeks, selected, onSelect, width }: { weeks: SkylineWeek[]; selected: number; onSelect: (i: number) => void; width: number }) {
  const { c } = useTheme();
  const height = 84;
  const max = Math.max(1, ...weeks.map((w) => w.plannedKm));
  const last = useRef(selected);
  const pick = (x: number) => {
    const i = Math.max(0, Math.min(weeks.length - 1, Math.floor((x / width) * weeks.length)));
    if (i !== last.current) {
      last.current = i;
      Haptics.selectionAsync();
      onSelect(i);
    }
  };
  return (
    <View style={{ marginHorizontal: space.lg, marginTop: space.md, marginBottom: space.md }}>
      <View
        accessibilityRole="adjustable"
        style={{ height, flexDirection: 'row', alignItems: 'flex-end', direction: 'ltr' }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => pick(e.nativeEvent.pageX - space.lg)}
        onResponderMove={(e) => pick(e.nativeEvent.pageX - space.lg)}>
        {weeks.map((w, i) => (
          <SkyBar key={w.index} w={w} max={max} selected={i === selected} height={height} index={i} />
        ))}
      </View>
      <View style={{ height: 1, backgroundColor: c.hairline }} />
    </View>
  );
}

// ───────────────────────── One week ─────────────────────────

function WeekPage({
  week,
  width,
  today,
  zones,
  runs,
  t,
  active,
  bottom,
}: {
  week: ScheduledWeek;
  width: number;
  today: string;
  zones: PaceZones;
  runs: RunRecord[];
  t: T;
  active: boolean;
  bottom: number;
}) {
  const { rtl } = useTheme();
  const days = Array.from({ length: 7 }, (_, i) => addDays(week.startDate, i));
  const milestone = week.template.milestone
    ? t(week.template.milestone === 'first5k' ? 'milestoneFirst5k' : week.template.milestone === 'first10k' ? 'milestoneFirst10k' : 'milestoneGoal')
    : null;
  return (
    <Animated.ScrollView style={{ width, direction: rtl ? 'rtl' : 'ltr' }} contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: bottom, gap: 8 }} showsVerticalScrollIndicator={false}>
      {milestone ? <MilestoneBanner text={milestone} color={phaseColor[week.template.phase]} /> : null}
      {days.map((date, i) => (
        <DayRow key={`${date}-${active}`} date={date} week={week} today={today} zones={zones} runs={runs} t={t} index={i} animate={active} />
      ))}
    </Animated.ScrollView>
  );
}

function MilestoneBanner({ text, color }: { text: string; color: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.control, backgroundColor: `${color}22` }}>
      <SymbolView name="flag.checkered" size={16} tintColor={color} />
      <Txt variant="bodyStrong" color={c.text}>
        {text}
      </Txt>
    </View>
  );
}

function DayRow({
  date,
  week,
  today,
  zones,
  runs,
  t,
  index,
  animate,
}: {
  date: string;
  week: ScheduledWeek;
  today: string;
  zones: PaceZones;
  runs: RunRecord[];
  t: T;
  index: number;
  animate: boolean;
}) {
  const { c, lang } = useTheme();
  const reduce = useReducedMotion();
  const sessions = week.sessions.filter((s) => s.date === date);
  const main: ScheduledSession | undefined = sessions.find((s) => s.slot !== 'optional');
  const optional = sessions.find((s) => s.slot === 'optional');
  const session = main ?? optional;
  const isToday = date === today;
  const past = date < today;
  const dayNum = parseDate(date).getDate();

  const dateColumn = (
    <View style={{ width: 46, alignItems: 'center' }}>
      <Txt variant="micro" color={isToday ? c.signal : c.muted} style={{ fontWeight: '600' }}>
        {fmtWeekday(date, lang, 'short')}
      </Txt>
      <Figure size={24} color={isToday ? c.text : past ? c.muted : c.text}>
        {dayNum}
      </Figure>
    </View>
  );

  let body: React.ReactNode;
  if (!session) {
    body = (
      <View style={{ flex: 1, height: 44, justifyContent: 'center' }}>
        <View style={{ height: 1, backgroundColor: c.hairline }} />
        <Txt variant="micro" muted style={{ position: 'absolute', backgroundColor: c.background, paddingEnd: space.sm }}>
          {t('rest')}
        </Txt>
      </View>
    );
  } else {
    const words = describeSession(session.template, zones, t);
    const run = session.runId ? runs.find((r) => r.id === session.runId) : undefined;
    const done = session.status === 'done';
    const off = session.status === 'skipped' || session.status === 'missed';
    const isOptional = session.slot === 'optional';
    const accent = isOptional ? c.muted : zoneColor[words.zone];
    body = (
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push(`/session/${session.id}`)}
        style={{
          flex: 1,
          borderRadius: radius.block,
          borderCurve: 'continuous',
          backgroundColor: isToday ? c.surfaceRaised : c.surface,
          borderWidth: 1,
          borderColor: isToday ? c.signal : c.hairline,
          padding: space.md,
          gap: space.sm,
          opacity: off ? 0.5 : 1,
          overflow: 'hidden',
        }}>
        <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, width: 4, backgroundColor: accent }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong" style={{ textDecorationLine: off ? 'line-through' : 'none' }}>
              {cap(words.name)}
            </Txt>
            <Txt variant="label" muted>
              {isOptional
                ? `${t('optional')} · ${t('minutes', { m: 15 })}`
                : done && run
                  ? `${t('done')} · ${ltr(`${(run.distanceM / 1000).toFixed(2)} km`)} · ${ltr(fmtDuration(run.movingSeconds))}`
                  : off
                    ? t(session.status === 'skipped' ? 'skipped' : 'missed')
                    : words.pace
                      ? ltr(`${fmtPaceRange(words.pace)} /km`)
                      : ''}
            </Txt>
            {session.movedFrom ? (
              <Txt variant="micro" color={c.warn}>
                {t('movedFrom', { date: fmtDayMonth(session.movedFrom, lang) })}
              </Txt>
            ) : null}
          </View>
          {session.template.totalKm > 0 ? (
            <View style={{ alignItems: 'flex-end', direction: 'ltr' }}>
              <Figure size={26} color={done ? accent : c.text}>
                {fmtKm(session.template.totalKm)}
              </Figure>
              <Figure size={typeScale.micro} weight="medium" color={c.muted}>
                km
              </Figure>
            </View>
          ) : (
            <SymbolView name="figure.strengthtraining.traditional" size={22} tintColor={c.muted} />
          )}
          {done ? <SymbolView name="checkmark.circle.fill" size={20} tintColor={accent} /> : null}
        </View>
        {session.template.segments.length > 1 ? <StructureGraph segments={session.template.segments} height={26} done={done} /> : null}
      </Pressable>
    );
  }

  return (
    <Animated.View
      entering={reduce || !animate ? undefined : FadeInDown.delay(index * 40).duration(360)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      {dateColumn}
      {body}
    </Animated.View>
  );
}
