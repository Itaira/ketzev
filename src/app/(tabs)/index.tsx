import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { Block, Button, Divider, Header, IconButton, Label, Row, Screen, StartButton } from '@/design/components';
import { Figure, Txt, useTheme } from '@/design/theme';
import { motion, space, type as typeScale } from '@/design/tokens';
import { describeAction } from '@/coach';
import type { Lang, PlanChange, PlanState, ScheduledSession, ScheduledWeek } from '@/domain/types';
import { estimateMinutes, fuelFor } from '@/fuel';
import { cap, describeSession, fmtDate, fmtDayMonth, fmtDuration, fmtGoal, fmtKm, fmtPaceRange, fmtWeekday, makeT, type StringKey, type T } from '@/i18n';
import { addDays, currentZones } from '@/plan';
import { beginRun } from '@/services/begin-run';
import { daysBetween, useToday, type TodayView } from '@/state/selectors';
import { actions, useApp } from '@/state/store';

export default function PlanScreen() {
  const { c, lang } = useTheme();
  const t = makeT(lang);
  const view = useToday();
  const canUndo = useApp((s) => (s.plan?.history.length ?? 0) > 0);
  const last = useApp((s) => s.plan?.history[s.plan.history.length - 1] ?? null);
  const pain = useApp((s) => s.plan?.pain ?? null);

  if (!view) return <Screen>{null}</Screen>;
  const { week } = view;
  const totalWeeks = view.projection.totalWeeks;
  const phaseKey = `phase${week?.template.phase ?? 1}` as StringKey;
  const title = week
    ? `${t('weekOf', { n: week.index + 1, total: totalWeeks })} · ${t(phaseKey)}`
    : t('nextSession');

  return (
    <Screen>
      <Header
        title={title}
        right={<IconButton icon="gearshape" label={t('settings')} onPress={() => router.push('/settings')} color={c.muted} />}
      />

      {pain?.stopped ? (
        <Block style={{ marginBottom: space.md, gap: space.md }}>
          <Txt>{t('painStopped')}</Txt>
          <Button label={t('painResume')} onPress={() => actions.resumeAfterPain()} />
        </Block>
      ) : pain?.active ? (
        <Block style={{ marginBottom: space.md }}>
          <Txt muted>{t('painActive')}</Txt>
        </Block>
      ) : null}

      <TodayBlock view={view} t={t} />

      {view.optional ? <OptionalRow session={view.optional} t={t} /> : null}

      {week ? <WeekStrip week={week} today={view.today} /> : null}

      <GoalLine view={view} t={t} />

      {canUndo && last ? (
        <Row style={{ marginTop: space.lg, justifyContent: 'space-between' }}>
          <Txt variant="label" muted style={{ flex: 1 }}>
            {changeText(last, view.plan, lang, t)}
          </Txt>
          <Button label={t('undo')} onPress={() => actions.undoPlanChange()} />
        </Row>
      ) : null}

      <Button label={t('wholePlan')} icon="list.bullet" onPress={() => router.push('/plan')} style={{ marginTop: space.xl }} />
    </Screen>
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

function TodayBlock({ view, t }: { view: TodayView; t: T }) {
  const { c, lang } = useTheme();
  const profile = useApp((s) => s.profile);
  const runs = useApp((s) => s.runs);
  const session = view.main && view.main.status === 'planned' ? view.main : null;
  const doneToday = view.main && view.main.status === 'done' ? view.main : null;
  const shown = session ?? view.upcoming;
  const countdown = useCountdown(profile.startTime, !!session, t);

  if (!shown) {
    return (
      <Block style={{ minHeight: 280, justifyContent: 'center' }}>
        <Txt variant="title">{doneToday ? t('done') : t('planComplete')}</Txt>
      </Block>
    );
  }

  const words = describeSession(shown.template, view.zones, t);
  const minutes = Math.round(estimateMinutes(shown.template, view.zones));
  const evening = Number(profile.startTime.split(':')[0]) >= 17;
  const days = daysBetween(view.today, shown.date);
  const when = session
    ? `${t(evening ? 'tonight' : 'today')} · ${profile.startTime}${countdown ? ` · ${countdown}` : ''}`
    : days === 1
      ? `${t('tomorrow')} · ${fmtDate(shown.date, lang)}`
      : `${fmtDate(shown.date, lang)} · ${t('inDays', { n: days })}`;
  const fuel = fuelFor({ today: session, tomorrow: view.tomorrow, profile, zones: view.zones, lang });
  const doneRun = doneToday ? runs.find((r) => r.id === doneToday.runId) : null;

  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/session/${shown.id}`)}>
      <Block style={{ paddingVertical: space.xl, gap: space.md }}>
        {doneToday ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <Label>{`${t('done')} · ${fmtKm(Math.round(((doneRun?.distanceM ?? 0) / 1000) * 10) / 10)} ${t('km')}${doneRun ? ` · ${fmtDuration(doneRun.movingSeconds)}` : ''}`}</Label>
          </Row>
        ) : null}
        <Label color={session ? c.signal : undefined}>{session ? when : `${t('nextSession')} · ${when}`}</Label>

        {shown.template.totalKm > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm, direction: 'ltr', alignSelf: 'flex-start' }}>
            <Figure size={typeScale.hero}>{fmtKm(shown.template.totalKm)}</Figure>
            <Figure size={typeScale.title} weight="medium" color={c.muted}>
              km
            </Figure>
          </View>
        ) : null}

        <Txt variant="heading">{cap(words.name)}</Txt>
        <Row style={{ flexWrap: 'wrap', gap: space.sm }}>
          {words.pace ? (
            <Figure size={typeScale.heading} weight="medium" color={c.muted}>
              {fmtPaceRange(words.pace)} /km
            </Figure>
          ) : null}
          {minutes > 0 ? <Txt muted>{`· ${t('about', { m: minutes })}`}</Txt> : null}
        </Row>
        {shown.movedFrom ? (
          <Txt variant="label" muted>
            {t('movedFrom', { date: fmtDate(shown.movedFrom, lang) })}
          </Txt>
        ) : null}

        {session ? (
          <>
            <Divider style={{ marginVertical: space.sm }} />
            <Pressable onPress={() => router.push('/fuel')} accessibilityRole="link">
              <Txt muted>{fuel.short}</Txt>
            </Pressable>
            <View style={{ alignItems: 'center', marginTop: space.lg }}>
              <StartButton label={t('start')} onPress={() => beginRun(session.id)} />
            </View>
          </>
        ) : null}
      </Block>
    </Pressable>
  );
}

function OptionalRow({ session, t }: { session: ScheduledSession; t: T }) {
  return (
    <Pressable onPress={() => router.push(`/session/${session.id}`)} accessibilityRole="button">
      <Block style={{ marginTop: space.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Label>{t('optional')}</Label>
          <Txt variant="bodyStrong">{t('strength')}</Txt>
        </View>
        <Txt muted>15 min</Txt>
      </Block>
    </Pressable>
  );
}

/** Seven days. A filled square is done, an outlined one is planned, a ring is optional. */
function WeekStrip({ week, today }: { week: ScheduledWeek; today: string }) {
  const { c, lang } = useTheme();
  const days = Array.from({ length: 7 }, (_, i) => addDays(week.startDate, i));
  return (
    <View style={{ flexDirection: 'row', marginTop: space.xl, justifyContent: 'space-between' }}>
      {days.map((date) => {
        const sessions = week.sessions.filter((s) => s.date === date);
        const main = sessions.find((s) => s.slot !== 'optional');
        const optional = sessions.find((s) => s.slot === 'optional');
        const isToday = date === today;
        const target = main ?? optional;
        const size = 14;
        let mark: React.ReactNode = <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: c.hairline }} />;
        if (main) {
          const done = main.status === 'done';
          const off = main.status === 'skipped' || main.status === 'missed';
          mark = (
            <View
              style={{
                width: size,
                height: size,
                borderRadius: 2,
                backgroundColor: done ? c.text : 'transparent',
                borderWidth: done ? 0 : 2,
                borderColor: off ? c.hairline : c.text,
              }}
            />
          );
        } else if (optional) {
          mark = (
            <View
              style={{
                width: size,
                height: size,
                borderRadius: size / 2,
                borderWidth: 1.5,
                borderColor: c.muted,
                backgroundColor: optional.status === 'done' ? c.muted : 'transparent',
              }}
            />
          );
        }
        return (
          <Pressable
            key={date}
            disabled={!target}
            onPress={() => target && router.push(`/session/${target.id}`)}
            accessibilityLabel={fmtDate(date, lang)}
            style={{ alignItems: 'center', gap: space.sm, minWidth: 40, paddingVertical: space.sm }}>
            <Txt variant="label" color={isToday ? c.text : c.muted}>
              {fmtWeekday(date, lang)}
            </Txt>
            <View style={{ height: 18, justifyContent: 'center' }}>{mark}</View>
            <View style={{ width: 16, height: 2, backgroundColor: isToday ? c.signal : 'transparent' }} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** The thin goal line: from 2 km, today's level, to 10 km. The marker moves after every run. */
function GoalLine({ view, t }: { view: TodayView; t: T }) {
  const { c, lang } = useTheme();
  const reduce = useReducedMotion();
  const p = view.projection;
  const fraction = Math.max(0, Math.min(1, (p.longestKm - 2) / 8));
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);
  useEffect(() => {
    const to = fraction * Math.max(0, width - 12);
    x.set(reduce ? to : withSpring(to, motion.spring));
  }, [fraction, width, reduce, x]);
  const marker = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const weeksToTen = p.first10kDate ? Math.max(0, Math.ceil(daysBetween(view.today, p.first10kDate) / 7)) : null;
  const goalTime = fmtGoal(view.plan.goal.targetSeconds);
  const trackKey = p.track === 'ahead' ? 'ahead' : p.track === 'behind' ? 'behind' : p.track === 'onTrack' ? 'onTrack' : null;

  return (
    <View style={{ marginTop: space.xl, gap: space.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt variant="bodyStrong">{t('goalLine', { time: goalTime })}</Txt>
        {trackKey ? (
          <Txt variant="label" muted>
            {t(trackKey)}
          </Txt>
        ) : null}
      </Row>
      <View
        style={{ height: 12, justifyContent: 'center', direction: 'ltr' }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={{ height: 2, backgroundColor: c.hairline }} />
        <Animated.View style={[{ position: 'absolute', left: 0, width: 12, height: 12, borderRadius: 6, backgroundColor: c.text }, marker]} />
      </View>
      <Row style={{ justifyContent: 'space-between', direction: 'ltr' }}>
        <Figure size={typeScale.label} weight="medium" color={c.muted}>
          {fmtKm(Math.round(p.longestKm * 10) / 10)} km
        </Figure>
        <Figure size={typeScale.label} weight="medium" color={c.muted}>
          10 km
        </Figure>
      </Row>
      <Txt variant="label" muted>
        {[
          weeksToTen !== null ? t('first10kIn', { n: weeksToTen }) : null,
          p.goalDate ? t('projected', { date: fmtDayMonth(p.goalDate, lang) }) : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </Txt>
    </View>
  );
}
