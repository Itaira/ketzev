import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { Block, Button, Divider, Header, IconButton, Label, Row, Screen, Stat } from '@/design/components';
import { RouteMap } from '@/design/route-map';
import { Figure, Txt, useTheme } from '@/design/theme';
import { radius, space, type as typeScale } from '@/design/tokens';
import type { RunPoint, RunRecord } from '@/domain/types';
import { fmtDate, fmtDistance, fmtDuration, fmtPace, makeT } from '@/i18n';
import { toRunRecord } from '@/run';
import { discardRun, getRecorder } from '@/services/tracker';
import { findSession } from '@/state/selectors';
import { actions, getState, useApp } from '@/state/store';
import { loadPoints } from '@/storage/db';

/** Counts from 0 to 1 once, for the totals. With Reduce Motion it is 1 from the start. */
function useCountUp(active: boolean, ms = 700): number {
  const reduce = useReducedMotion();
  const [k, setK] = useState(active && !reduce ? 0 : 1);
  useEffect(() => {
    if (!active || reduce) return;
    const start = Date.now();
    let raf = 0;
    const step = () => {
      const p = Math.min(1, (Date.now() - start) / ms);
      setK(1 - Math.pow(1 - p, 3));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [active, reduce, ms]);
  return k;
}

export default function SummaryScreen() {
  const { c, lang, font } = useTheme();
  const t = makeT(lang);
  const { id, sessionId } = useLocalSearchParams<{ id: string; sessionId?: string }>();
  const pending = id === 'pending';
  const saved = useApp((s) => s.runs.find((r) => r.id === id));
  const weightKg = useApp((s) => s.profile.weightKg);

  // A run that has just finished is built from the recorder and held until Save.
  const draft = useMemo<{ run: RunRecord; points: RunPoint[] } | null>(() => {
    if (!pending) return null;
    const rec = getRecorder();
    const found = findSession(getState().plan, sessionId || undefined);
    const run = toRunRecord(rec, {
      id: `run-${rec.startedAt}`,
      sessionId: found?.session.id,
      kind: found?.session.template.kind ?? 'free',
    });
    return { run, points: rec.points };
  }, [pending, sessionId]);

  const run = pending ? draft?.run : saved;
  const points = useMemo(() => (pending ? (draft?.points ?? []) : id ? loadPoints(id) : []), [pending, draft, id]);

  const [effort, setEffort] = useState<number | null>(null);
  const [pain, setPain] = useState<boolean | null>(null);
  const [note, setNote] = useState('');
  const k = useCountUp(pending);

  if (!run) {
    return (
      <Screen>
        <Header title={t('summary')} right={<IconButton icon="xmark" label={t('close')} onPress={() => router.back()} />} />
      </Screen>
    );
  }

  const km = run.distanceM / 1000;
  const kcal = Math.round(km * weightKg);

  const save = () => {
    actions.saveRun({ ...run, effort: effort ?? undefined, pain: pain ?? undefined, note: note.trim() || undefined }, points);
    discardRun();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace('/');
  };

  const discard = () => {
    Alert.alert(t('discardRun'), undefined, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('discardRun'),
        style: 'destructive',
        onPress: () => {
          discardRun();
          router.replace('/');
        },
      },
    ]);
  };

  return (
    <Screen bottomInset={space.xxl}>
      <Header
        title={`${t('summary')} · ${fmtDate(run.date, lang)}`}
        right={pending ? undefined : <IconButton icon="xmark" label={t('close')} onPress={() => router.back()} />}
      />

      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm, direction: 'ltr', alignSelf: 'flex-start' }}>
        <Figure size={typeScale.hero}>{fmtDistance(run.distanceM * k)}</Figure>
        <Figure size={typeScale.title} weight="medium" color={c.muted}>
          km
        </Figure>
      </View>

      <Row style={{ justifyContent: 'space-between', marginTop: space.lg, direction: 'ltr' }}>
        <Stat value={fmtDuration(run.movingSeconds * k)} label={t('time')} />
        <Stat value={fmtPace(run.avgPaceSecPerKm)} unit="/km" label={t('avgPace')} />
        {run.timed ? <Stat value={fmtDuration(run.timed.seconds)} label={`${run.timed.distanceKm} km`} color={c.signal} /> : null}
      </Row>
      <Txt variant="label" muted style={{ marginTop: space.md }}>
        {t('energy', { kcal })}
      </Txt>

      <RouteMap points={points} style={{ marginTop: space.xl }} />

      {run.splits.length > 0 ? (
        <Block style={{ marginTop: space.lg, gap: space.sm }}>
          <Label>{t('splits')}</Label>
          {run.splits.map((s) => {
            const pace = s.partialM ? s.seconds / (s.partialM / 1000) : s.seconds;
            const slowest = Math.max(...run.splits.map((x) => (x.partialM ? x.seconds / (x.partialM / 1000) : x.seconds)));
            return (
              <View key={s.km} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, direction: 'ltr' }}>
                <Figure size={typeScale.body} weight="medium" color={c.muted} style={{ width: 44 }}>
                  {s.partialM ? (s.partialM / 1000).toFixed(2) : s.km}
                </Figure>
                <View style={{ flex: 1, height: 6, backgroundColor: c.hairline }}>
                  <View style={{ height: 6, width: `${Math.min(100, (pace / slowest) * 100)}%`, backgroundColor: c.text }} />
                </View>
                <Figure size={typeScale.body} weight="medium" style={{ width: 56, textAlign: 'right' }}>
                  {fmtPace(pace)}
                </Figure>
              </View>
            );
          })}
        </Block>
      ) : null}

      {pending ? (
        <>
          <Divider style={{ marginVertical: space.xl }} />
          <Txt variant="heading">{t('effortTitle')}</Txt>
          <View style={{ flexDirection: 'row', gap: 4, marginTop: space.md, direction: 'ltr' }}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
              const on = effort !== null && n <= effort;
              return (
                <Pressable
                  key={n}
                  accessibilityRole="button"
                  accessibilityLabel={String(n)}
                  onPress={() => {
                    Haptics.impactAsync(n >= 8 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
                    setEffort(n);
                  }}
                  style={{
                    flex: 1,
                    height: 52,
                    borderRadius: radius.control,
                    backgroundColor: on ? c.signalFill : c.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Figure size={typeScale.body} weight="medium" color={on ? c.onSignal : c.muted}>
                    {n}
                  </Figure>
                </Pressable>
              );
            })}
          </View>
          <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
            <Txt variant="micro" muted>
              {t('effortLow')}
            </Txt>
            <Txt variant="micro" muted>
              {t('effortHigh')}
            </Txt>
          </Row>

          <Txt variant="heading" style={{ marginTop: space.xl }}>
            {t('painTitle')}
          </Txt>
          <Row style={{ marginTop: space.md }}>
            <Button label={t('painNo')} kind={pain === false ? 'solid' : 'quiet'} onPress={() => setPain(false)} style={{ flex: 1 }} />
            <Button label={t('painYes')} kind={pain === true ? 'solid' : 'quiet'} onPress={() => setPain(true)} style={{ flex: 1 }} />
          </Row>
          {pain ? (
            <Txt muted style={{ marginTop: space.md }}>
              {t('painRule')}
            </Txt>
          ) : null}

          <Txt variant="heading" style={{ marginTop: space.xl }}>
            {t('noteTitle')}
          </Txt>
          <TextInput
            value={note}
            onChangeText={setNote}
            multiline
            placeholderTextColor={c.muted}
            style={{
              marginTop: space.md,
              minHeight: 72,
              padding: space.md,
              borderRadius: radius.control,
              backgroundColor: c.surface,
              color: c.text,
              fontFamily: font.regular,
              fontSize: typeScale.body,
              textAlign: lang === 'he' ? 'right' : 'left',
              textAlignVertical: 'top',
            }}
          />

          <Button label={t('saveRun')} kind="solid" onPress={save} style={{ marginTop: space.xl }} />
          <Button label={t('discardRun')} onPress={discard} style={{ marginTop: space.md }} />
        </>
      ) : (
        <>
          {run.effort ? (
            <Txt muted style={{ marginTop: space.lg }}>
              {`${t('effortTitle')} ${run.effort}/10`}
            </Txt>
          ) : null}
          {run.note ? <Txt style={{ marginTop: space.md }}>{run.note}</Txt> : null}
        </>
      )}
    </Screen>
  );
}
