import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Block, Button, Divider, Header, IconButton, Label, Row, Screen } from '@/design/components';
import { Figure, Txt, useTheme } from '@/design/theme';
import { space, type as typeScale } from '@/design/tokens';
import type { RunRecord, ScheduledSession, Segment } from '@/domain/types';
import { estimateMinutes } from '@/fuel';
import { cap, describeSession, fmtDate, fmtKm, fmtMetres, fmtPaceRange, makeT, zoneRange, type StringKey } from '@/i18n';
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

export default function SessionScreen() {
  const { c, lang } = useTheme();
  const t = makeT(lang);
  const { id } = useLocalSearchParams<{ id: string }>();
  const plan = useApp((s) => s.plan);
  const today = useApp((s) => s.today);
  const runs = useApp((s) => s.runs);
  const [moving, setMoving] = useState(false);
  const found = findSession(plan, id);

  if (!plan || !found) {
    return (
      <Screen>
        <Header title="" right={<IconButton icon="xmark" label={t('close')} onPress={() => router.back()} />} />
      </Screen>
    );
  }

  const { session, week } = found;
  const zones = currentZones(plan);
  const words = describeSession(session.template, zones, t);
  const minutes = Math.round(estimateMinutes(session.template, zones));
  const planned = session.status === 'planned';
  const startable = planned && session.template.totalKm > 0 && session.date >= week.startDate && today >= week.startDate;
  const options = planned && moving ? moveOptions(plan, session.id, today, runs) : [];
  const whyKey: StringKey =
    week.template.lighter && session.template.kind !== 'benchmark'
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

  const apply = (action: Parameters<typeof actions.applyPlanAction>[0]) => {
    const result = actions.applyPlanAction(action);
    if (!result.ok) Alert.alert(t('blocked'), result.reason);
    else router.back();
  };

  const markDone = () => {
    actions.saveRun(manualRun(session, minutes, today), []);
    router.back();
  };

  return (
    <Screen bottomInset={space.xxl}>
      <Header
        title={`${fmtDate(session.date, lang)}${statusText ? ` · ${statusText}` : ''}`}
        right={<IconButton icon="xmark" label={t('close')} onPress={() => router.back()} />}
      />

      {session.template.totalKm > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm, direction: 'ltr', alignSelf: 'flex-start' }}>
          <Figure size={typeScale.hero}>{fmtKm(session.template.totalKm)}</Figure>
          <Figure size={typeScale.title} weight="medium" color={c.muted}>
            km
          </Figure>
        </View>
      ) : null}
      <Txt variant="title" style={{ marginTop: space.sm }}>
        {cap(words.name)}
      </Txt>
      {session.movedFrom ? (
        <Txt variant="label" muted style={{ marginTop: 4 }}>
          {t('movedFrom', { date: fmtDate(session.movedFrom, lang) })}
        </Txt>
      ) : null}

      {words.pace ? (
        <Block style={{ marginTop: space.lg, gap: 4 }}>
          <Label>{t(`zone_${words.zone}` as StringKey)}</Label>
          <Figure size={typeScale.title}>{fmtPaceRange(words.pace)} /km</Figure>
          <Txt muted>{t(`feel_${words.zone === 'veryEasy' ? 'easy' : words.zone}` as StringKey)}</Txt>
          {minutes > 0 ? <Txt muted>{t('about', { m: minutes })}</Txt> : null}
        </Block>
      ) : null}

      <View style={{ marginTop: space.lg, gap: space.sm }}>
        {words.lines.map((line) => (
          <Txt key={line}>{line}</Txt>
        ))}
        {session.template.kind === 'strength' && week.template.planWeek >= 5 ? <Txt muted>{t('bonusBody', { km: fmtKm(bonusKm) })}</Txt> : null}
        {week.template.phase === 1 && session.template.totalKm > 0 ? <Txt muted>{t('walkBreaks')}</Txt> : null}
        <Txt muted>{t(whyKey)}</Txt>
      </View>

      {session.template.segments.length > 1 ? (
        <Block style={{ marginTop: space.lg, gap: space.sm }}>
          {session.template.segments.map((seg, i) => (
            <SegmentRow key={i} seg={seg} range={zoneRange(seg.zone, zones)} />
          ))}
        </Block>
      ) : null}

      {planned ? (
        <View style={{ marginTop: space.xl, gap: space.md }}>
          {startable ? <Button label={t('startSession', { what: words.name })} kind="signal" icon="play.fill" onPress={() => beginRun(session.id)} /> : null}
          {session.slot !== 'optional' ? (
            <Row>
              <Button label={t('move')} onPress={() => setMoving((m) => !m)} style={{ flex: 1 }} />
              <Button label={t('skip')} onPress={() => apply({ type: 'skipSession', sessionId: session.id })} style={{ flex: 1 }} />
            </Row>
          ) : null}
          <Button label={t('markDone')} icon="checkmark" onPress={markDone} />
        </View>
      ) : null}

      {moving ? (
        <View style={{ marginTop: space.lg, gap: space.sm }}>
          <Divider />
          <Txt variant="heading" style={{ marginTop: space.md }}>
            {t('moveTitle')}
          </Txt>
          {options.length === 0 ? (
            <Txt muted>{t('moveNone')}</Txt>
          ) : (
            options.map((date) => (
              <Button key={date} label={fmtDate(date, lang)} onPress={() => apply({ type: 'moveSession', sessionId: session.id, toDate: date })} />
            ))
          )}
        </View>
      ) : null}
    </Screen>
  );
}

function SegmentRow({ seg, range }: { seg: Segment; range: ReturnType<typeof zoneRange> }) {
  const { c, lang } = useTheme();
  const t = makeT(lang);
  const fast = seg.kind === 'rep' || seg.kind === 'timed' || seg.kind === 'finish';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={{ width: 4, height: 22, backgroundColor: fast ? c.text : c.hairline }} />
      <Txt variant={fast ? 'bodyStrong' : 'body'} muted={!fast} style={{ flex: 1 }}>
        {`${fmtMetres(seg.distanceM, t)} ${t(`zone_${seg.zone}` as StringKey)}`}
      </Txt>
      {range ? (
        <Figure size={typeScale.label} weight="medium" color={c.muted}>
          {fmtPaceRange(range)}
        </Figure>
      ) : null}
    </View>
  );
}
