import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Divider, Header, IconButton, Label, Screen } from '@/design/components';
import { Figure, Txt, useTheme } from '@/design/theme';
import { space, type as typeScale } from '@/design/tokens';
import type { ScheduledSession, ScheduledWeek } from '@/domain/types';
import { cap, describeSession, fmtDayMonth, fmtKm, makeT, type StringKey, type T } from '@/i18n';
import { currentZones } from '@/plan';
import { useApp } from '@/state/store';

/** Every week of the plan, grouped by phase. Past weeks show planned against done. */
export default function WholePlan() {
  const { lang } = useTheme();
  const t = makeT(lang);
  const plan = useApp((s) => s.plan);
  const today = useApp((s) => s.today);
  if (!plan) return <Screen>{null}</Screen>;
  const zones = currentZones(plan);

  return (
    <Screen bottomInset={space.xxl}>
      <Header title={t('wholePlan')} right={<IconButton icon="xmark" label={t('close')} onPress={() => router.back()} />} />
      {plan.weeks.map((week, i) => {
        const newPhase = i === 0 || plan.weeks[i - 1].template.phase !== week.template.phase;
        return (
          <View key={week.index}>
            {newPhase ? (
              <Txt variant="title" style={{ marginTop: space.xl, marginBottom: space.sm }}>
                {t(`phase${week.template.phase}` as StringKey)}
              </Txt>
            ) : null}
            <WeekRow week={week} today={today} t={t} describe={(s) => cap(describeSession(s.template, zones, t).name)} />
            <Divider />
          </View>
        );
      })}
    </Screen>
  );
}

function WeekRow({ week, today, t, describe }: { week: ScheduledWeek; today: string; t: T; describe: (s: ScheduledSession) => string }) {
  const { c, lang } = useTheme();
  const mains = week.sessions.filter((s) => s.slot !== 'optional');
  const total = mains.reduce((sum, s) => sum + s.template.totalKm, 0);
  const current = today >= week.startDate && today < nextWeek(week.startDate);
  const milestone = week.template.milestone
    ? t(week.template.milestone === 'first5k' ? 'milestoneFirst5k' : week.template.milestone === 'first10k' ? 'milestoneFirst10k' : 'milestoneGoal')
    : null;
  return (
    <View style={{ paddingVertical: space.md, gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Label color={current ? c.signal : undefined}>
          {`${t('weekN', { n: week.index + 1 })} · ${fmtDayMonth(week.startDate, lang)}${
            week.template.lighter ? ` · ${t('lighterWeek')}` : week.template.taper ? ` · ${t('taperWeek')}` : ''
          }`}
        </Label>
        <Figure size={typeScale.label} weight="medium" color={c.muted}>
          {fmtKm(Math.round(total * 10) / 10)} km
        </Figure>
      </View>
      {mains.map((s) => {
        const off = s.status === 'skipped' || s.status === 'missed';
        return (
          <Pressable key={s.id} onPress={() => router.push(`/session/${s.id}`)} accessibilityRole="button">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 32 }}>
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 2,
                  backgroundColor: s.status === 'done' ? c.text : 'transparent',
                  borderWidth: s.status === 'done' ? 0 : 1.5,
                  borderColor: off ? c.hairline : c.text,
                }}
              />
              <Figure size={typeScale.body} style={{ width: 44 }} color={off ? c.muted : undefined}>
                {fmtKm(s.template.totalKm)}
              </Figure>
              <Txt style={{ flex: 1, textDecorationLine: off ? 'line-through' : 'none' }} muted={off}>
                {describe(s)}
              </Txt>
            </View>
          </Pressable>
        );
      })}
      {milestone ? (
        <Txt variant="bodyStrong" color={c.signal}>
          {milestone}
        </Txt>
      ) : null}
    </View>
  );
}

function nextWeek(start: string): string {
  const [y, m, d] = start.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 7));
  return dt.toISOString().slice(0, 10);
}
