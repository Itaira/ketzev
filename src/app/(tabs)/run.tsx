import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, FadeIn, FadeInDown, interpolate, useAnimatedRef, useAnimatedStyle, useReducedMotion, useScrollOffset } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Block, Label, Row } from '@/design/components';
import { GlassCard, GlassChip, GlassCircle, GlassPill, MapBackdrop, useBackdrop } from '@/design/glass';
import { RollingNumber } from '@/design/gfx/RollingNumber';
import { RouteSketch } from '@/design/gfx/RouteSketch';
import { StructureGraph } from '@/design/gfx/StructureGraph';
import { Figure, Txt, useTheme } from '@/design/theme';
import { ease, overMap, space, type as typeScale, zoneColor } from '@/design/tokens';
import type { RunRecord } from '@/domain/types';
import { cap, describeSession, fmtDate, fmtDuration, fmtKm, fmtPace, fmtPaceRange, ltr, makeT, type T } from '@/i18n';
import { beginRun } from '@/services/begin-run';
import { useToday } from '@/state/selectors';
import { useApp } from '@/state/store';
import { personalRecords, totals } from '@/stats';
import { loadPoints } from '@/storage/db';

/**
 * Quick start. The tab opens ready to run: the map of where you are standing,
 * one large start control, today's session preselected, a one-tap switch to a
 * free run. History, with the shape of every route, sits underneath.
 */
export default function RunScreen() {
  const { c, lang } = useTheme();
  const t = makeT(lang);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const backdrop = useBackdrop();
  const reduce = useReducedMotion();
  const view = useToday();
  const allRuns = useApp((s) => s.runs);
  const runs = useMemo(() => allRuns.filter((r) => r.kind !== 'strength'), [allRuns]);
  const planned = view?.main && view.main.status === 'planned' ? view.main : null;
  const [free, setFree] = useState(false);
  const useSession = planned && !free;
  const words = planned && view ? describeSession(planned.template, view.zones, t) : null;
  const [here, setHere] = useState<{ latitude: number; longitude: number } | null>(null);

  // The map only appears once location has been allowed (at the first Start).
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const p = await Location.getForegroundPermissionsAsync();
        if (p.status !== 'granted') return;
        const last = await Location.getLastKnownPositionAsync();
        if (alive && last) setHere({ latitude: last.coords.latitude, longitude: last.coords.longitude });
      })();
      return () => {
        alive = false;
      };
    }, []),
  );

  const heroHeight = Math.round(Math.min(640, height * 0.68));
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(scrollRef);
  // As on Today: the map sinks at half speed (and stretches when pulled down), and the
  // session card falls back and shrinks so the history below glides up over it.
  const mapStyle = useAnimatedStyle(() => {
    if (reduce) return {};
    const y = offset.get();
    return {
      transform: [
        { translateY: interpolate(y, [-300, 0, heroHeight], [-150, 0, heroHeight * 0.5], Extrapolation.CLAMP) },
        { scale: interpolate(y, [-300, 0], [1.3, 1], Extrapolation.CLAMP) },
      ],
    };
  });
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
  const tot = totals(runs);
  const rec = personalRecords(runs);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <StatusBar style="light" />
      <Animated.ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: heroHeight }, mapStyle]}>
          <MapBackdrop height={heroHeight} route={here ? null : backdrop.route} center={here ?? backdrop.center} />
        </Animated.View>
        <View style={{ paddingTop: insets.top + space.sm, paddingHorizontal: 20, gap: 12, minHeight: heroHeight - 40, justifyContent: 'space-between' }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <GlassChip>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: here ? '#3DDC97' : zoneColor.tempo }} />
              <Txt variant="label" color={overMap.text} style={{ fontWeight: '600' }}>
                {here ? 'GPS' : t('runReady')}
              </Txt>
            </GlassChip>
            <GlassCircle icon="chart.bar" label={t('progress')} onPress={() => router.push('/progress')} onMap />
          </Row>

          <Animated.View style={[{ gap: 12 }, stackStyle]}>
            {planned ? (
              <GlassCard onMap intensity={30} style={{ borderRadius: 22, padding: 3, flexDirection: 'row' }}>
                <ModeTab label={t('plannedSession')} on={!free} onPress={() => setFree(false)} />
                <ModeTab label={t('freeRun')} on={free} onPress={() => setFree(true)} />
              </GlassCard>
            ) : null}

            <GlassCard onMap intensity={30} style={{ borderRadius: 30, padding: 18 }}>
              {useSession && words ? (
                <Animated.View key="session" entering={reduce ? undefined : FadeIn.duration(ease.enter)}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, direction: 'ltr', alignSelf: 'flex-start' }}>
                    <RollingNumber value={fmtKm(planned.template.totalKm)} size={88} color={overMap.text} />
                    <Figure size={22} weight="medium" color={overMap.sub}>
                      km
                    </Figure>
                  </View>
                  <Txt variant="bodyStrong" color={overMap.text} style={{ fontSize: 17 }}>
                    {cap(words.name)}
                    {words.pace ? <Txt color={overMap.sub}>{` · ${ltr(`${fmtPaceRange(words.pace)} /km`)}`}</Txt> : null}
                  </Txt>
                  {planned.template.segments.length > 1 ? (
                    <View style={{ marginTop: space.md }}>
                      <StructureGraph segments={planned.template.segments} height={32} />
                    </View>
                  ) : null}
                </Animated.View>
              ) : (
                <Animated.View key="free" entering={reduce ? undefined : FadeIn.duration(ease.enter)}>
                  <Txt variant="title" color={overMap.text} style={{ fontSize: 34, lineHeight: 40 }}>
                    {t('freeRun')}
                  </Txt>
                  <Txt color={overMap.sub}>{t('runReady')}</Txt>
                </Animated.View>
              )}
              <GlassPill label={t('startRun')} onPress={() => beginRun(useSession ? planned.id : undefined)} style={{ marginTop: 16 }} />
            </GlassCard>
          </Animated.View>
        </View>

        <View style={{ paddingHorizontal: space.lg, marginTop: space.md, gap: space.md }}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/progress')}>
            <Block style={{ gap: space.md }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Label>{t('progress')}</Label>
                <SymbolView name="chevron.forward" size={12} tintColor={c.muted} />
              </Row>
              <Row style={{ justifyContent: 'space-between', direction: 'ltr' }}>
                <Tile value={tot.km.toFixed(1)} unit="km" label={t('totalKm')} />
                <Tile value={String(tot.runs)} label={t('totalRuns')} />
                <Tile value={rec.longestRun ? rec.longestRun.value.toFixed(1) : '—'} unit={rec.longestRun ? 'km' : undefined} label={t('longestRun')} />
                <Tile value={rec.fastestKm ? fmtPace(rec.fastestKm.value) : '—'} label={t('recFastestKm')} />
              </Row>
            </Block>
          </Pressable>

          <Txt variant="heading" style={{ marginTop: space.md }}>
            {t('history')}
          </Txt>
          {runs.length === 0 ? (
            <Block>
              <Txt muted>{t('noRuns')}</Txt>
            </Block>
          ) : (
            [...runs].reverse().map((r, i) => <HistoryRow key={r.id} run={r} t={t} index={i} />)
          )}
        </View>
      </Animated.ScrollView>
    </View>
  );
}

function ModeTab({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={{ flex: 1, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? 'rgba(255,255,255,0.18)' : 'transparent' }}>
      <Txt variant="label" color={on ? overMap.text : overMap.sub} style={{ fontWeight: '600' }}>
        {label}
      </Txt>
    </Pressable>
  );
}

function Tile({ value, unit, label }: { value: string; unit?: string; label: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
        <Figure size={20}>{value}</Figure>
        {unit ? (
          <Figure size={typeScale.micro} weight="medium" color={c.muted}>
            {unit}
          </Figure>
        ) : null}
      </View>
      <Txt variant="micro" muted numberOfLines={1}>
        {label}
      </Txt>
    </View>
  );
}

/** One past run, with the shape of its route drawn beside it. */
function HistoryRow({ run, t, index }: { run: RunRecord; t: T; index: number }) {
  const { c, lang } = useTheme();
  const reduce = useReducedMotion();
  const points = useMemo(() => (run.manual ? [] : loadPoints(run.id)), [run.id, run.manual]);
  return (
    <Animated.View entering={reduce ? undefined : FadeInDown.delay(Math.min(index, 6) * 50).duration(360)}>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/summary/[id]', params: { id: run.id } })}>
        <Block style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md }}>
          <View style={{ width: 64, height: 64, borderRadius: 16, borderCurve: 'continuous', backgroundColor: overMap.fallback.dark[1], alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {points.length > 1 ? (
              <RouteSketch points={points} size={64} color={overMap.route.dark} stroke={2.5} animate={index < 4} delay={200 + index * 80} />
            ) : (
              <SymbolView name="figure.run" size={24} tintColor={overMap.route.dark} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">{cap(run.kind === 'free' ? t('freeRun') : t(run.kind))}</Txt>
            <Txt variant="label" muted>
              {fmtDate(run.date, lang)}
            </Txt>
          </View>
          <View style={{ alignItems: 'flex-end', direction: 'ltr' }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
              <Figure size={24}>{(run.distanceM / 1000).toFixed(2)}</Figure>
              <Figure size={typeScale.micro} weight="medium" color={c.muted}>
                km
              </Figure>
            </View>
            <Figure size={typeScale.label} weight="medium" color={c.muted}>
              {fmtDuration(run.movingSeconds)} · {fmtPace(run.avgPaceSecPerKm)}
            </Figure>
          </View>
        </Block>
      </Pressable>
    </Animated.View>
  );
}
