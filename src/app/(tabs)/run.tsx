import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Block, Chip, Divider, Header, Label, Row, Screen, StartButton, Stat } from '@/design/components';
import { Figure, Txt, useTheme } from '@/design/theme';
import { space, type as typeScale } from '@/design/tokens';
import type { RunRecord } from '@/domain/types';
import { cap, describeSession, fmtDate, fmtDuration, fmtKm, fmtPace, fmtPaceRange, makeT, type T } from '@/i18n';
import { addDays } from '@/plan';
import { beginRun } from '@/services/begin-run';
import { useToday } from '@/state/selectors';
import { useApp } from '@/state/store';

/**
 * Quick start: the tab opens ready to run. One large start control, today's
 * session preselected, a one-tap switch to a free run. History and progress below.
 */
export default function RunScreen() {
  const { c, lang } = useTheme();
  const t = makeT(lang);
  const view = useToday();
  const runs = useApp((s) => s.runs);
  const planned = view?.main && view.main.status === 'planned' ? view.main : null;
  const [free, setFree] = useState(false);
  const useSession = planned && !free;
  const words = planned && view ? describeSession(planned.template, view.zones, t) : null;

  return (
    <Screen>
      <Header title={t('tabRun')} />

      <Block style={{ alignItems: 'center', paddingVertical: space.xxl, gap: space.lg }}>
        {planned ? (
          <Row>
            <Chip label={t('plannedSession')} selected={!free} onPress={() => setFree(false)} />
            <Chip label={t('freeRun')} selected={free} onPress={() => setFree(true)} />
          </Row>
        ) : (
          <Label>{t('freeRun')}</Label>
        )}

        {useSession && words ? (
          <View style={{ alignItems: 'center', gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm, direction: 'ltr' }}>
              <Figure size={typeScale.display}>{fmtKm(planned.template.totalKm)}</Figure>
              <Figure size={typeScale.heading} weight="medium" color={c.muted}>
                km
              </Figure>
            </View>
            <Txt variant="bodyStrong">{cap(words.name)}</Txt>
            {words.pace ? (
              <Figure size={typeScale.body} weight="medium" color={c.muted}>
                {fmtPaceRange(words.pace)} /km
              </Figure>
            ) : null}
          </View>
        ) : (
          <Txt muted center>
            {t('runReady')}
          </Txt>
        )}

        <StartButton label={t('start')} size={136} onPress={() => beginRun(useSession ? planned.id : undefined)} />
      </Block>

      <Progress runs={runs} t={t} />

      <Txt variant="heading" style={{ marginTop: space.xl, marginBottom: space.md }}>
        {t('history')}
      </Txt>
      {runs.length === 0 ? (
        <Txt muted>{t('noRuns')}</Txt>
      ) : (
        [...runs].reverse().map((r, i) => (
          <View key={r.id}>
            {i > 0 ? <Divider /> : null}
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/summary/[id]', params: { id: r.id } })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, gap: space.md }}>
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong">{fmtDate(r.date, lang)}</Txt>
                  <Txt variant="label" muted>
                    {cap(r.kind === 'free' ? t('freeRun') : t(r.kind))}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end', direction: 'ltr' }}>
                  <Figure size={typeScale.heading}>{(r.distanceM / 1000).toFixed(2)} km</Figure>
                  <Figure size={typeScale.label} weight="medium" color={c.muted}>
                    {fmtDuration(r.movingSeconds)} · {fmtPace(r.avgPaceSecPerKm)} /km
                  </Figure>
                </View>
              </View>
            </Pressable>
          </View>
        ))
      )}
    </Screen>
  );
}

/** Weekly distance for the last eight weeks, plus the headline numbers. */
function Progress({ runs, t }: { runs: RunRecord[]; t: T }) {
  const { c } = useTheme();
  const today = useApp((s) => s.today);
  const plan = useApp((s) => s.plan);

  const data = useMemo(() => {
    // Weeks start on Sunday.
    const d = new Date(`${today}T12:00:00`);
    const thisSunday = addDays(today, -d.getDay());
    const weeks = Array.from({ length: 8 }, (_, i) => addDays(thisSunday, -7 * (7 - i)));
    const totals = weeks.map((start) => {
      const end = addDays(start, 7);
      return runs.filter((r) => r.date >= start && r.date < end).reduce((sum, r) => sum + r.distanceM, 0) / 1000;
    });
    const longest = runs.reduce((m, r) => Math.max(m, r.distanceM), 0) / 1000;
    const sessions = plan ? plan.weeks.flatMap((w) => w.sessions).filter((s) => s.slot !== 'optional' && s.date <= today) : [];
    const done = sessions.filter((s) => s.status === 'done').length;
    return { totals, longest, done, planned: sessions.length };
  }, [runs, today, plan]);

  const max = Math.max(1, ...data.totals);
  return (
    <Block style={{ marginTop: space.lg, gap: space.lg }}>
      <Row style={{ justifyContent: 'space-between', direction: 'ltr' }}>
        <Stat value={data.longest.toFixed(1)} unit="km" label={t('longestRun')} />
        <Stat value={String(runs.length)} label={t('totalRuns')} />
        <Stat value={`${data.done}/${data.planned}`} label={t('consistency')} />
      </Row>
      <View>
        <Label>{t('weeklyDistance')}</Label>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 72, gap: 6, marginTop: space.sm, direction: 'ltr' }}>
          {data.totals.map((km, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
              <View
                style={{
                  width: '100%',
                  height: Math.max(2, (km / max) * 60),
                  backgroundColor: i === data.totals.length - 1 ? c.text : c.muted,
                  opacity: km === 0 ? 0.3 : 1,
                }}
              />
            </View>
          ))}
        </View>
        <Row style={{ justifyContent: 'space-between', marginTop: 4, direction: 'ltr' }}>
          <Figure size={typeScale.micro} weight="medium" color={c.muted}>
            −7 wk
          </Figure>
          <Figure size={typeScale.micro} weight="medium" color={c.muted}>
            {data.totals[data.totals.length - 1].toFixed(1)} km
          </Figure>
        </Row>
      </View>
    </Block>
  );
}
