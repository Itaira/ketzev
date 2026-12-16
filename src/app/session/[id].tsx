import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassCircle, GlassPill, GlassSheet, HoldToStart, Press, SheetCloseButton } from '@/design/glass';
import { Figure, Txt, useTheme } from '@/design/theme';
import { glass, space, zoneColor } from '@/design/tokens';
import type { PaceRange, RunRecord, ScheduledSession, Segment } from '@/domain/types';
import { estimateMinutes } from '@/fuel';
import { cap, describeSession, fmtDate, fmtKm, fmtMetres, fmtPace, fmtPaceRange, fmtWeekday, ltr, makeT, parseDate, zoneRange, type StringKey } from '@/i18n';
import { currentZones, moveOptions } from '@/plan';
import { beginRun } from '@/services/begin-run';
import { findSession } from '@/state/selectors';
import { actions, useApp } from '@/state/store';

/** A run marked done by hand, without GPS: the planned distance at the estimated time. */
function manualRun(session: ScheduledSession, minutes: number, today: string): RunRecord {
  const seconds = minutes * 60;
  const now = Date.now();
  return {
    id: `run-${now}`,
    startedAt: now - seconds * 1000,
    endedAt: now,
    date: today,
    sessionId: session.id,
    kind: session.template.kind,
    distanceM: session.template.totalKm * 1000,
    movingSeconds: seconds,
    avgPaceSecPerKm: session.template.totalKm > 0 ? seconds / session.template.totalKm : 0,
    splits: [],
    manual: true,
  };
}

/** The session as a sheet of glass over the screen it was opened from. */
export default function SessionScreen() {
  const { c, dark, lang } = useTheme();
  const t = makeT(lang);
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const { id } = useLocalSearchParams<{ id: string }>();
  const plan = useApp((s) => s.plan);
  const today = useApp((s) => s.today);
  const runs = useApp((s) => s.runs);
  const profile = useApp((s) => s.profile);
  const [moving, setMoving] = useState(false);
  const [more, setMore] = useState(false);
  const [why, setWhy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const found = findSession(plan, id);

  if (!plan || !found) return <View style={{ flex: 1 }} />;

  const { session, week } = found;
  const zones = currentZones(plan);
  const words = describeSession(session.template, zones, t);
  const km = session.template.totalKm;
  const minutes = Math.round(estimateMinutes(session.template, zones));
  const planned = session.status === 'planned';
  const isStrength = session.template.kind === 'strength';
  const startable = planned && km > 0 && today >= week.startDate && today <= session.date;
  // Distance can be nudged for ordinary runs; benchmarks and the time trial have fixed distances.
  const adjustable = planned && km > 0 && (session.template.kind === 'easy' || session.template.kind === 'long' || session.template.kind === 'quality');
  const options = planned && moving ? moveOptions(plan, session.id, today, runs) : [];
  const whyKey: StringKey =
    session.template.kind === 'strength'
      ? 'why_strength'
      : week.template.lighter && session.template.kind !== 'benchmark'
        ? 'why_lighter'
        : session.template.kind === 'long'
          ? 'why_long'
          : session.template.kind === 'quality'
            ? 'why_quality'
            : session.template.kind === 'benchmark'
              ? 'why_benchmark'
              : session.template.kind === 'timeTrial'
                ? 'why_timeTrial'
                : 'why_easy';
  const statusText = session.status === 'done' ? t('done') : session.status === 'skipped' ? t('skipped') : session.status === 'missed' ? t('missed') : null;
  const bonusKm = Math.min(4, week.template.long.totalKm / 2);
  const isToday = session.date === today;
  const evening = Number(profile.startTime.split(':')[0]) >= 17;
  const when = `${isToday ? t(evening ? 'tonight' : 'today') : fmtDate(session.date, lang)}${isToday ? ` · ${profile.startTime}` : ''}${statusText ? ` · ${statusText}` : ''}`;
  const avg = km > 0 && minutes > 0 ? (minutes * 60) / km : 0;
  const inset = dark ? glass.inset.dark : glass.inset.light;

  const apply = (action: Parameters<typeof actions.applyPlanAction>[0], close = true) => {
    const result = actions.applyPlanAction(action);
    if (!result.ok) {
      if (close) Alert.alert(t('blocked'), result.reason);
      else setNotice(result.reason);
      return false;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setNotice(null);
    if (close) router.back();
    return true;
  };
  const nudge = (delta: number) => {
    const next = Math.round((km + delta) * 2) / 2;
    if (next < 1) return;
    Haptics.selectionAsync();
    apply({ type: 'changeSession', sessionId: session.id, totalKm: next }, false);
  };

  return (
    <GlassSheet
      footer={
        startable || (planned && isStrength) ? (
          isStrength ? (
            <GlassPill label={t('beginStrength')} onPress={() => router.replace({ pathname: '/strength', params: { sessionId: session.id } })} />
          ) : (
            <HoldToStart label={t('holdToStart')} holdingLabel={t('keepHolding')} onStart={() => beginRun(session.id)} />
          )
        ) : null
      }>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 4, paddingBottom: insets.bottom + 100 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <SheetCloseButton label={t('close')} />
          {planned ? <GlassCircle icon="ellipsis" label={t('move')} onPress={() => setMore((m) => !m)} size={42} /> : null}
        </View>

        <View style={{ alignItems: 'center', marginTop: 6 }}>
          <Txt variant="bodyStrong" color={c.signal} style={{ fontSize: 14 }}>
            {when}
          </Txt>
          <Txt variant="title" center style={{ marginTop: 4, fontSize: 26 }}>
            {cap(words.name)}
          </Txt>
          {session.movedFrom ? (
            <Txt variant="label" color={zoneColor.tempo} style={{ marginTop: 4 }}>
              {t('movedFrom', { date: fmtDate(session.movedFrom, lang) })}
            </Txt>
          ) : null}
        </View>

        {isStrength ? (
          <View style={{ alignItems: 'center', marginTop: space.lg }}>
            <SymbolView name="figure.strengthtraining.traditional" size={56} tintColor={c.signal} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', marginTop: 18, direction: 'ltr' }}>
            <BigStat value={fmtKm(km)} label="km" />
            <BigStat value={minutes > 0 ? String(minutes) : '–'} label={t('minutesWord')} divided />
            <BigStat value={avg > 0 ? fmtPace(avg) : '–'} label={t('avgPerKm')} />
          </View>
        )}

        {adjustable ? (
          <View style={{ marginTop: 18, flexDirection: 'row', alignItems: 'center', gap: 10, direction: 'ltr' }}>
            <Press onPress={() => nudge(-0.5)} label="−0.5 km" haptic="none">
              <View style={[styles.round, { backgroundColor: inset }]}>
                <SymbolView name="minus" size={18} tintColor={c.text} />
              </View>
            </Press>
            <View style={[styles.value, { backgroundColor: inset }]}>
              <Figure size={18}>{`${fmtKm(km)} km`}</Figure>
            </View>
            <Press onPress={() => nudge(0.5)} label="+0.5 km" haptic="none">
              <View style={[styles.round, { backgroundColor: inset }]}>
                <SymbolView name="plus" size={18} tintColor={c.text} />
              </View>
            </Press>
          </View>
        ) : null}
        {notice ? (
          <Animated.View entering={reduce ? undefined : FadeIn.duration(200)}>
            <Txt variant="label" color={c.warn} center style={{ marginTop: 8 }}>
              {notice}
            </Txt>
          </Animated.View>
        ) : null}

        {more && planned ? (
          <Animated.View entering={reduce ? undefined : FadeIn.duration(200)} style={[styles.group, { backgroundColor: inset, marginTop: 14 }]}>
            {session.slot !== 'optional' ? (
              <>
                <Row label={t('move')} icon="arrow.left.arrow.right" onPress={() => setMoving((m) => !m)} />
                <Divider />
                <Row label={t('skip')} icon="forward.end" onPress={() => apply({ type: 'skipSession', sessionId: session.id })} />
                <Divider />
              </>
            ) : null}
            <Row label={t('markDone')} icon="checkmark" onPress={() => (actions.saveRun(manualRun(session, minutes || 15, today), []), router.back())} />
            {moving ? (
              <View style={{ padding: 14, gap: 10 }}>
                <Txt variant="label" muted>
                  {t('moveTitle')}
                </Txt>
                {options.length === 0 ? (
                  <Txt muted>{t('moveNone')}</Txt>
                ) : (
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    {options.map((date) => (
                      <Press key={date} label={fmtDate(date, lang)} onPress={() => apply({ type: 'moveSession', sessionId: session.id, toDate: date })}>
                        <View style={{ width: 58, height: 68, borderRadius: 16, borderCurve: 'continuous', backgroundColor: c.surfaceRaised, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                          <Txt variant="micro" muted>
                            {fmtWeekday(date, lang, 'short')}
                          </Txt>
                          <Figure size={22}>{parseDate(date).getDate()}</Figure>
                        </View>
                      </Press>
                    ))}
                  </View>
                )}
              </View>
            ) : null}
          </Animated.View>
        ) : null}

        <Animated.View layout={reduce ? undefined : LinearTransition.duration(220)} style={[styles.group, { backgroundColor: inset, marginTop: 14 }]}>
          {words.pace ? (
            <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt variant="bodyStrong">{t('targetPace')}</Txt>
                <Txt muted>{ltr(`${fmtPaceRange(words.pace)} /km`)}</Txt>
              </View>
              <PaceBand range={words.pace} color={zoneColor[words.zone]} />
              <Txt variant="label" muted style={{ marginTop: 8 }}>
                {t(`feel_${words.zone === 'veryEasy' ? 'easy' : words.zone}` as StringKey)}
              </Txt>
            </View>
          ) : null}

          {session.template.segments.length > 1 ? (
            <>
              {words.pace ? <Divider /> : null}
              <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>
                <Txt variant="bodyStrong">{t('structure')}</Txt>
                {session.template.segments.map((seg, i) => (
                  <SegmentRow key={i} seg={seg} range={zoneRange(seg.zone, zones)} />
                ))}
              </View>
            </>
          ) : null}

          {words.pace || session.template.segments.length > 1 ? <Divider /> : null}
          <Press onPress={() => setWhy((w) => !w)} haptic="none">
            <View style={{ paddingHorizontal: 16, paddingVertical: 14, gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Txt variant="bodyStrong">{t('whyThisRun')}</Txt>
                <SymbolView name={why ? 'chevron.up' : 'chevron.down'} size={13} tintColor={c.muted} />
              </View>
              <Txt muted>{t(whyKey)}</Txt>
              {why ? (
                <View style={{ gap: 6 }}>
                  {words.lines.map((line) => (
                    <Txt key={line}>{line}</Txt>
                  ))}
                  {isStrength && week.template.planWeek >= 5 ? <Txt muted>{t('bonusBody', { km: fmtKm(bonusKm) })}</Txt> : null}
                  {km > 0 ? <Txt muted>{t('warmupRoutine')}</Txt> : null}
                  {week.template.phase === 1 && session.template.kind === 'long' ? <Txt muted>{t(week.template.planWeek <= 4 ? 'walkPlan' : 'walkBreaks')}</Txt> : null}
                </View>
              ) : null}
            </View>
          </Press>
        </Animated.View>
      </ScrollView>
    </GlassSheet>
  );
}

function BigStat({ value, label, divided }: { value: string; label: string; divided?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', borderLeftWidth: divided ? 1 : 0, borderRightWidth: divided ? 1 : 0, borderColor: c.hairline }}>
      <Figure size={30}>{value}</Figure>
      <Txt variant="label" muted>
        {label}
      </Txt>
    </View>
  );
}

/** Where the target range sits between 1:30 faster and 1:30 slower than it. */
function PaceBand({ range, color }: { range: PaceRange; color: string }) {
  const { c } = useTheme();
  const lo = range.fast - 90;
  const hi = range.slow + 90;
  const at = (v: number) => `${((v - lo) / (hi - lo)) * 100}%` as const;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, direction: 'ltr' }}>
      <Figure size={12} weight="medium" color={c.muted}>
        {fmtPace(lo)}
      </Figure>
      <View style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: c.surfaceRaised }}>
        <View style={{ position: 'absolute', left: at(range.fast), right: `${100 - ((range.slow - lo) / (hi - lo)) * 100}%`, top: 0, bottom: 0, borderRadius: 3, backgroundColor: color }} />
      </View>
      <Figure size={12} weight="medium" color={c.muted}>
        {fmtPace(hi)}
      </Figure>
    </View>
  );
}

function Row({ label, icon, onPress }: { label: string; icon: React.ComponentProps<typeof SymbolView>['name']; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress}>
      <View style={{ height: 50, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <SymbolView name={icon} size={16} tintColor={c.signal} />
        <Txt variant="bodyStrong" style={{ flex: 1 }}>
          {label}
        </Txt>
      </View>
    </Press>
  );
}

function Divider() {
  const { c } = useTheme();
  return <View style={{ height: 1, backgroundColor: c.hairline, marginStart: 16 }} />;
}

function SegmentRow({ seg, range }: { seg: Segment; range: ReturnType<typeof zoneRange> }) {
  const { c, lang } = useTheme();
  const t = makeT(lang);
  const fast = seg.kind === 'rep' || seg.kind === 'timed' || seg.kind === 'finish';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: zoneColor[seg.zone], opacity: fast ? 1 : 0.5 }} />
      <Txt variant={fast ? 'bodyStrong' : 'body'} muted={!fast} style={{ flex: 1 }}>
        {`${fmtMetres(seg.distanceM, t)} ${t(`zone_${seg.zone}` as StringKey)}`}
      </Txt>
      {range ? (
        <Figure size={13} weight="medium" color={c.muted}>
          {fmtPaceRange(range)}
        </Figure>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  round: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  value: { flex: 1, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  group: { borderRadius: 22, borderCurve: 'continuous', overflow: 'hidden' },
});
