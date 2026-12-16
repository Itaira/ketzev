import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, FadeInDown, interpolate, useAnimatedRef, useAnimatedStyle, useReducedMotion, useScrollOffset } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { describeAction } from '@/coach';
import { Block, Button, Row } from '@/design/components';
import { GlassCard, GlassChip, GlassCircle, GlassPill, MapBackdrop, Press, useBackdrop } from '@/design/glass';
import { RollingNumber } from '@/design/gfx/RollingNumber';
import { Figure, Txt, useTheme } from '@/design/theme';
import { ease, overMap, space, zoneColor } from '@/design/tokens';
import type { Lang, PlanChange, PlanState, ScheduledSession } from '@/domain/types';
import { estimateMinutes, fuelFor } from '@/fuel';
import { cap, describeSession, fmtDate, fmtDayMonth, fmtDuration, fmtGoal, fmtKm, fmtPaceRange, fmtWeekday, ltr, makeT, parseDate, type StringKey, type T } from '@/i18n';
import { addDays, currentZones } from '@/plan';
import { beginRun } from '@/services/begin-run';
import { daysBetween, useToday, type TodayView } from '@/state/selectors';
import { actions, useApp } from '@/state/store';
import { planSkyline, weekSummary } from '@/stats';

/** Fades up a few points, one after another down the page. No overshoot. */
function Rise({ index, children }: { index: number; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return <Animated.View entering={reduce ? undefined : FadeInDown.delay(index * ease.stagger).duration(ease.enter)}>{children}</Animated.View>;
}

export default function TodayScreen() {
  const { c, lang } = useTheme();
  const t = makeT(lang);
  const view = useToday();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const backdrop = useBackdrop();
  const last = useApp((s) => s.plan?.history[s.plan.history.length - 1] ?? null);
  const pain = useApp((s) => s.plan?.pain ?? null);
  const reduce = useReducedMotion();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(scrollRef);
  const mapHeight = Math.round(Math.min(640, height * 0.7));

  // The map sinks at half speed as the page scrolls; pulled down, it stretches.
  const mapStyle = useAnimatedStyle(() => {
    if (reduce) return {};
    const y = offset.get();
    return {
      transform: [
        { translateY: interpolate(y, [-300, 0, mapHeight], [-150, 0, mapHeight * 0.5], Extrapolation.CLAMP) },
        { scale: interpolate(y, [-300, 0], [1.3, 1], Extrapolation.CLAMP) },
      ],
    };
  });
  // Tonight's card falls back and shrinks a little, so the cards below glide up and stack over it.
  const stackStyle = useAnimatedStyle(() => {
    if (reduce) return {};
    const y = offset.get();
    return {
      transform: [
        { translateY: interpolate(y, [0, 420], [0, 210], Extrapolation.CLAMP) },
        { scale: interpolate(y, [0, 420], [1, 0.9], Extrapolation.CLAMP) },
      ],
    };
  });

  if (!view) return <View style={{ flex: 1, backgroundColor: c.background }} />;
  const week = view.week;
  const phaseKey = `phase${week?.template.phase ?? 1}` as StringKey;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <StatusBar style="light" />
      <Animated.ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: mapHeight }, mapStyle]}>
          <MapBackdrop height={mapHeight} route={backdrop.route} center={backdrop.center} />
        </Animated.View>

        <View style={{ paddingTop: insets.top + space.sm, paddingHorizontal: 20, gap: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <GlassChip>
              <Txt variant="label" color={overMap.text} style={{ fontWeight: '600' }}>
                {week ? `${t('weekN', { n: week.index + 1 })} · ${t(phaseKey)}` : t('appName')}
              </Txt>
            </GlassChip>
            <GlassCircle icon="gearshape" label={t('settings')} onPress={() => router.push('/settings')} onMap />
          </Row>

          <Animated.View style={stackStyle}>
            <Rise index={1}>
              <SessionCard view={view} t={t} />
            </Rise>
          </Animated.View>

          {pain?.stopped ? (
            <Block style={{ gap: space.md }}>
              <Txt>{t('painStopped')}</Txt>
              <Button label={t('painResume')} onPress={() => actions.resumeAfterPain()} />
            </Block>
          ) : pain?.active ? (
            <Block>
              <Txt muted>{t('painActive')}</Txt>
            </Block>
          ) : null}

          <Rise index={2}>
            <WeekCard view={view} t={t} lang={lang} />
          </Rise>

          {last ? (
            <Rise index={3}>
              <Block style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <SymbolView name="arrow.triangle.swap" size={18} tintColor={c.muted} />
                <Txt variant="label" muted style={{ flex: 1 }}>
                  {changeText(last, view.plan, lang, t)}
                </Txt>
                <Button label={t('undo')} onPress={() => actions.undoPlanChange()} />
              </Block>
            </Rise>
          ) : null}

          <Rise index={4}>
            <GoalCard view={view} t={t} lang={lang} />
          </Rise>

          <Rise index={5}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <FuelTile view={view} t={t} />
              <Press onPress={() => router.push('/coach')} style={{ flex: 1 }}>
                <Block style={{ flex: 1, paddingVertical: 14 }}>
                  <Txt variant="label" color={c.signal} style={{ fontWeight: '600' }}>
                    {t('tabCoach')}
                  </Txt>
                  <Txt variant="bodyStrong" style={{ marginTop: 4 }}>
                    {t('coachAsk')}
                  </Txt>
                  <Txt variant="label" muted>
                    {t('coachAskBody')}
                  </Txt>
                </Block>
              </Press>
            </View>
          </Rise>
        </View>
      </Animated.ScrollView>
    </View>
  );
}

/** The latest plan change in the app language. Engine summaries themselves are English only. */
function changeText(change: PlanChange, plan: PlanState, lang: Lang, t: T): string {
  const a = change.action;
  if (a.type === 'engine') return t(`engine_${a.reason}` as StringKey);
  if (a.type === 'moveSession' || a.type === 'skipSession') {
    const session = plan.weeks.flatMap((w) => w.sessions).find((s) => s.id === a.sessionId);
    const what = session ? cap(describeSession(session.template, currentZones(plan), t).name) : '';
    return a.type === 'moveSession' ? t('changeMoved', { what, date: fmtDate(a.toDate, lang) }) : t('changeSkipped', { what });
  }
  return describeAction(a, plan, lang);
}

/** "in 2 h 10 min" until the usual start time, or null once it has passed. */
function useCountdown(startTime: string, active: boolean, t: T): string | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, [active]);
  if (!active) return null;
  const [h, m] = startTime.split(':').map(Number);
  const start = new Date(now);
  start.setHours(h, m, 0, 0);
  const mins = Math.round((start.getTime() - now) / 60000);
  if (mins <= 0) return null;
  return mins >= 60 ? t('inHours', { h: Math.floor(mins / 60), m: mins % 60 }) : t('inMinutes', { m: mins });
}

// ───────────────────────── Tonight ─────────────────────────

/** Tonight's run as one quiet glass card over the map, with Start inside it. */
function SessionCard({ view, t }: { view: TodayView; t: T }) {
  const { lang } = useTheme();
  const profile = useApp((s) => s.profile);
  const runs = useApp((s) => s.runs);
  const session = view.main && view.main.status === 'planned' ? view.main : null;
  const doneToday = view.main && view.main.status === 'done' ? view.main : null;
  const shown = session ?? view.upcoming;
  const countdown = useCountdown(profile.startTime, !!session, t);
  const words = shown ? describeSession(shown.template, view.zones, t) : null;
  const minutes = shown ? Math.round(estimateMinutes(shown.template, view.zones)) : 0;
  const evening = Number(profile.startTime.split(':')[0]) >= 17;
  const days = shown ? daysBetween(view.today, shown.date) : 0;
  const doneRun = doneToday ? runs.find((r) => r.id === doneToday.runId) : null;

  const when = !shown
    ? ''
    : session
      ? `${t(evening ? 'tonight' : 'today')} · ${profile.startTime}${countdown ? ` · ${countdown}` : ''}`
      : days === 1
        ? `${t('nextSession')} · ${t('tomorrow')}`
        : `${t('nextSession')} · ${fmtDate(shown.date, lang)}`;

  return (
    <GlassCard onMap intensity={30} style={{ borderRadius: 30, padding: 18 }}>
      {doneToday ? (
        <Row style={{ gap: space.sm, marginBottom: space.sm }}>
          <SymbolView name="checkmark.circle.fill" size={18} tintColor={overMap.accent} />
          <Txt variant="label" color={overMap.text}>
            {`${t('done')} · ${ltr(`${((doneRun?.distanceM ?? 0) / 1000).toFixed(2)} km`)}${doneRun ? ` · ${ltr(fmtDuration(doneRun.movingSeconds))}` : ''}`}
          </Txt>
        </Row>
      ) : null}

      {shown && words ? (
        <Press onPress={() => router.push(`/session/${shown.id}`)}>
          <Txt variant="bodyStrong" color={overMap.accent} style={{ fontSize: 15 }}>
            {when}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, direction: 'ltr', alignSelf: 'flex-start', marginTop: 2 }}>
            <RollingNumber value={fmtKm(shown.template.totalKm)} size={session ? 104 : 80} color={overMap.text} />
            <Figure size={24} weight="medium" color={overMap.sub}>
              km
            </Figure>
          </View>
          <Txt variant="bodyStrong" color={overMap.text} style={{ fontSize: 17, marginTop: 2 }}>
            {cap(words.name)}
            <Txt color={overMap.sub}>
              {words.pace ? ` · ${ltr(`${fmtPaceRange(words.pace)} /km`)}` : ''}
              {!words.pace && minutes > 0 ? ` · ${t('about', { m: minutes })}` : ''}
              {' ›'}
            </Txt>
          </Txt>
        </Press>
      ) : (
        <Txt variant="title" color={overMap.text}>
          {t('planComplete')}
        </Txt>
      )}

      {session ? (
        <GlassPill label={t('startRun')} onPress={() => beginRun(session.id)} style={{ marginTop: 16 }} />
      ) : view.optional ? (
        <Press onPress={() => router.push(`/session/${view.optional!.id}`)} style={{ marginTop: 16 }}>
          <Row style={{ gap: space.md }}>
            <SymbolView name="figure.strengthtraining.traditional" size={20} tintColor={overMap.text} />
            <View style={{ flex: 1 }}>
              <Txt variant="label" color={overMap.sub}>{`${t('today')} · ${t('optional')}`}</Txt>
              <Txt variant="bodyStrong" color={overMap.text}>
                {cap(t('strength'))}
              </Txt>
            </View>
            <SymbolView name="chevron.forward" size={13} tintColor={overMap.sub} />
          </Row>
        </Press>
      ) : null}
    </GlassCard>
  );
}

// ───────────────────────── This week ─────────────────────────

function WeekCard({ view, t, lang }: { view: TodayView; t: T; lang: Lang }) {
  const { c } = useTheme();
  const runs = useApp((s) => s.runs);
  const week = view.week;
  if (!week) return null;
  const sum = weekSummary(week, runs);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week.startDate, i));

  return (
    <Block style={{ paddingTop: 14, paddingBottom: 16 }}>
      <Press onPress={() => router.push('/plan')}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="label" color={c.signal} style={{ fontWeight: '600' }}>
            {week.template.lighter ? t('lighterWeek') : t('thisWeek')}
          </Txt>
          <Txt variant="label" muted>
            {t('runsOfPlanned', { done: sum.sessionsDone, planned: sum.sessionsPlanned, km: fmtKm(sum.plannedKm) })}
          </Txt>
        </Row>
      </Press>
      <View style={{ flexDirection: 'row', marginTop: 12 }}>
        {days.map((date) => (
          <Day key={date} date={date} sessions={week.sessions.filter((s) => s.date === date)} today={view.today} lang={lang} />
        ))}
      </View>
    </Block>
  );
}

/** One day: its letter, and its date in a circle. Today is filled; a planned run is ringed; a done run is ticked. */
function Day({ date, sessions, today, lang }: { date: string; sessions: ScheduledSession[]; today: string; lang: Lang }) {
  const { c } = useTheme();
  const main = sessions.find((s) => s.slot !== 'optional');
  const optional = sessions.find((s) => s.slot === 'optional');
  const target = main ?? optional;
  const isToday = date === today;
  const done = main?.status === 'done';
  const off = main?.status === 'skipped' || main?.status === 'missed';
  const zone = main ? (main.template.reps?.zone ?? (main.template.kind === 'benchmark' || main.template.kind === 'timeTrial' ? 'timed' : 'easy')) : 'easy';
  const ring = main && !done && !isToday ? (zone === 'easy' ? c.signal : zoneColor[zone]) : 'transparent';

  return (
    <Press onPress={target ? () => router.push(`/session/${target.id}`) : undefined} label={fmtDate(date, lang)} style={{ flex: 1, alignItems: 'center', gap: 6, opacity: off ? 0.45 : 1 }}>
      <Txt variant="micro" muted>
        {fmtWeekday(date, lang)}
      </Txt>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: isToday ? c.signalFill : done ? c.surfaceRaised : 'transparent',
          borderWidth: 1.5,
          borderColor: isToday ? c.signalFill : ring,
        }}>
        {done && !isToday ? (
          <SymbolView name="checkmark" size={13} weight="bold" tintColor={c.signal} />
        ) : (
          <Figure size={15} weight={isToday || main ? 'heavy' : 'medium'} color={isToday ? c.onSignal : main ? c.signal : c.text}>
            {parseDate(date).getDate()}
          </Figure>
        )}
      </View>
      <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: optional ? c.muted : 'transparent' }} />
    </Press>
  );
}

// ───────────────────────── Goal ─────────────────────────

function GoalCard({ view, t, lang }: { view: TodayView; t: T; lang: Lang }) {
  const { c } = useTheme();
  const runs = useApp((s) => s.runs);
  const skyline = planSkyline(view.plan, runs, view.today);
  const current = Math.max(0, skyline.findIndex((w) => w.state === 'current'));
  const share = skyline.length ? Math.round((current / skyline.length) * 100) : 0;
  const p = view.projection;
  const trackKey = p.track === 'ahead' ? 'ahead' : p.track === 'behind' ? 'behind' : p.track === 'onTrack' ? 'onTrack' : null;
  const sub = [trackKey ? t(trackKey) : null, p.goalDate ? t('projected', { date: fmtDayMonth(p.goalDate, lang) }) : null].filter(Boolean).join(' · ');

  return (
    <Press onPress={() => router.push('/progress')}>
      <Block style={{ paddingVertical: 14 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="label" color={c.signal} style={{ fontWeight: '600' }}>
            {t('goalLabel')}
          </Txt>
          <Figure size={13} weight="medium" color={c.muted}>{`${share}%`}</Figure>
        </Row>
        <Txt variant="bodyStrong" style={{ fontSize: 18, marginTop: 4 }}>
          {t('goalLine', { time: fmtGoal(view.plan.goal.targetSeconds) })}
        </Txt>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surfaceRaised, marginTop: 10, overflow: 'hidden' }}>
          <View style={{ width: `${share}%`, height: 6, borderRadius: 3, backgroundColor: c.signalFill }} />
        </View>
        {sub ? (
          <Txt variant="label" muted style={{ marginTop: 8 }}>
            {sub}
          </Txt>
        ) : null}
      </Block>
    </Press>
  );
}

// ───────────────────────── Fuel ─────────────────────────

function FuelTile({ view, t }: { view: TodayView; t: T }) {
  const { lang } = useTheme();
  const profile = useApp((s) => s.profile);
  const today = view.main && view.main.status !== 'skipped' ? view.main : null;
  const fuel = fuelFor({ today, tomorrow: view.tomorrow, profile, zones: view.zones, lang });
  return (
    <Press onPress={() => router.push('/fuel')} style={{ flex: 1 }}>
      <Block style={{ flex: 1, paddingVertical: 14 }}>
        <Txt variant="label" color={zoneColor.tempo} style={{ fontWeight: '600' }}>
          {t('fuelToday')}
        </Txt>
        <Txt variant="bodyStrong" style={{ marginTop: 4 }} numberOfLines={1}>
          {fuel.title}
        </Txt>
        <Txt variant="label" muted numberOfLines={2}>
          {fuel.short}
        </Txt>
      </Block>
    </Press>
  );
}
