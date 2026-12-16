import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { AppleMaps } from 'expo-maps';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInUp, FadeOutUp, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassCard, GlassChip, GlassPill, HoldToStart } from '@/design/glass';
import { RollingNumber } from '@/design/gfx/RollingNumber';
import { Figure, ThemeProvider, Txt, useTheme } from '@/design/theme';
import { live, motion, overMap, palettes, space, zoneColor } from '@/design/tokens';
import type { PaceRange, Segment, Split } from '@/domain/types';
import { cap, describeSession, fmtDistance, fmtDuration, fmtKm, fmtMetres, fmtPace, makeT, zoneRange, type StringKey, type T } from '@/i18n';
import { currentZones } from '@/plan';
import { elevationStats } from '@/run';
import { finishRun, pauseRun, resumeRun, startRun, useRecorder } from '@/services/tracker';
import { findSession } from '@/state/selectors';
import { getState } from '@/state/store';

const { width: W, height: H } = Dimensions.get('window');
const START_SIZE = 112;
/** How far the start circle must grow to cover the screen from near the bottom. */
const FLOOD_SCALE = (Math.hypot(W, H) * 2) / START_SIZE;

type Stage = 'flood' | 'count' | 'running';

/**
 * The live run screen and the start moment: the start control grows until it is
 * the screen and counts 3-2-1 inside itself; then the run opens on the navy map,
 * the route drawing itself as you go. Always dark, whatever the phone's theme,
 * so it reads at a glance outdoors in the evening.
 */
export default function LiveScreen() {
  const { lang } = useTheme();
  const { height: screenH } = useWindowDimensions();
  const t = makeT(lang);
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const { sessionId } = useLocalSearchParams<{ sessionId?: string }>();
  const rec = useRecorder();

  const [stage, setStage] = useState<Stage>(reduce ? 'count' : 'flood');
  const [count, setCount] = useState(3);
  const [foregroundOnly, setForegroundOnly] = useState(false);
  const [lap, setLap] = useState<Split | null>(null);
  const lapCount = useRef(0);
  const mapRef = useRef<AppleMaps.MapView>(null);
  const started = useRef(false);

  const scale = useSharedValue(reduce ? FLOOD_SCALE : 1);
  const flood = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  // 1. The control becomes the screen.
  useEffect(() => {
    if (reduce) return;
    scale.set(
      withTiming(FLOOD_SCALE, { duration: 420, easing: Easing.bezier(0.3, 0, 0.1, 1) }, (finished) => {
        if (finished) runOnJS(setStage)('count');
      }),
    );
  }, [reduce, scale]);

  // 2. Three, two, one — a tick in the hand for each.
  useEffect(() => {
    if (stage !== 'count') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
    const id = setTimeout(() => {
      if (count <= 1) setStage('running');
      else setCount(count - 1);
    }, 800);
    return () => clearTimeout(id);
  }, [stage, count]);

  // 3. Go.
  useEffect(() => {
    if (stage !== 'running' || started.current) return;
    started.current = true;
    const state = getState();
    const found = findSession(state.plan, sessionId);
    const segments: Segment[] = found?.session.template.segments ?? [];
    const zones = state.plan ? currentZones(state.plan) : null;
    // The "ease off" cue belongs to the all-easy runs of Phase 1.
    const allEasy = segments.length > 0 && segments.every((s) => s.zone === 'easy');
    const easeOff = zones && found && found.week.template.phase === 1 && allEasy ? zones.easy.fast : undefined;
    startRun({ segments, easeOffFasterThan: easeOff, lang }).then((mode) => setForegroundOnly(mode === 'foreground'));
  }, [stage, sessionId, lang]);

  // Each finished kilometre drops in as a banner for a few seconds.
  const fullSplits = rec.splits.filter((x) => !x.partialM);
  const latest = fullSplits[fullSplits.length - 1];
  useEffect(() => {
    if (fullSplits.length <= lapCount.current || !latest) return;
    lapCount.current = fullSplits.length;
    setLap(latest);
    const id = setTimeout(() => setLap(null), 5000);
    return () => clearTimeout(id);
  }, [fullSplits.length, latest]);

  // The map opens on the first fix; after that MapKit follows the runner by itself.
  const firstPoint = rec.points[0];
  const mapStart = useMemo(() => (firstPoint ? { coordinates: { latitude: firstPoint.lat - 0.0016, longitude: firstPoint.lon }, zoom: 15.6 } : null), [firstPoint]);
  useEffect(() => {
    if (!firstPoint) return;
    // With no argument the camera locks onto the runner's position natively.
    const id = setTimeout(() => mapRef.current?.setCameraPosition().catch(() => {}), 800);
    return () => clearTimeout(id);
  }, [firstPoint]);

  const onFinish = async () => {
    await finishRun();
    router.replace({ pathname: '/summary/[id]', params: { id: 'pending', sessionId: sessionId ?? '' } });
  };

  const paused = rec.status === 'paused' || rec.autoPaused;
  const seg = rec.segments[rec.segmentIndex];
  const nextSeg = rec.segments[rec.segmentIndex + 1];
  const avgPace = rec.distanceM > 20 ? rec.movingMs / 1000 / (rec.distanceM / 1000) : null;
  const planZones = getState().plan ? currentZones(getState().plan!) : null;
  const target: PaceRange | null = seg && planZones ? zoneRange(seg.zone, planZones) : null;
  const route = rec.points;
  const lastPoint = route[route.length - 1];
  const climb = elevationStats(route);
  const found = findSession(getState().plan, sessionId);
  const title = found && planZones ? cap(describeSession(found.session.template, planZones, t).name) : t('freeRun');
  const kmNow = Math.floor(rec.distanceM / 1000) + 1;
  const kmShare = (rec.distanceM % 1000) / 1000;
  const recent = fullSplits.slice(-3);

  return (
    <View style={{ flex: 1, backgroundColor: live.countdownBackground }}>
      <StatusBar style="light" />
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: W / 2 - START_SIZE / 2,
            top: H - insets.bottom - 220,
            width: START_SIZE,
            height: START_SIZE,
            borderRadius: START_SIZE / 2,
            backgroundColor: live.background,
          },
          flood,
        ]}
      />

      {stage === 'count' && count > 0 ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Animated.View key={count} entering={reduce ? undefined : FadeIn.duration(motion.quick)}>
            <Figure size={220} color={live.text}>
              {count}
            </Figure>
          </Animated.View>
        </View>
      ) : null}

      {stage === 'running' ? (
        <ThemeProvider lang={lang} force="dark">
          <Animated.View entering={reduce ? undefined : FadeIn.duration(motion.slow)} style={[StyleSheet.absoluteFill, { backgroundColor: palettes.dark.background }]}>
            {/* The route so far, on the navy map, fading into the page. */}
            <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: screenH * 0.6, direction: 'ltr' }}>
              {lastPoint ? (
                <AppleMaps.View
                  ref={mapRef}
                  style={StyleSheet.absoluteFill}
                  colorScheme={AppleMaps.MapColorScheme.DARK}
                  cameraPosition={mapStart ?? undefined}
                  properties={{ isMyLocationEnabled: true, pointsOfInterest: { including: [] } }}
                  polylines={[
                    {
                      // A fixed id lets the map grow this line in place instead of removing and re-adding it.
                      id: 'route',
                      // Thinned so a long run stays light to redraw.
                      coordinates: route
                        .filter((_, i) => i % Math.max(1, Math.floor(route.length / 400)) === 0 || i === route.length - 1)
                        .map((pt) => ({ latitude: pt.lat, longitude: pt.lon })),
                      color: overMap.route.dark,
                      width: 6,
                    },
                  ]}
                  uiSettings={{ compassEnabled: false, myLocationButtonEnabled: false, scaleBarEnabled: false, togglePitchEnabled: false }}
                />
              ) : (
                <LinearGradient colors={[...overMap.fallback.dark]} style={StyleSheet.absoluteFill} />
              )}
              <View style={[StyleSheet.absoluteFill, { backgroundColor: overMap.navy }]} />
              <LinearGradient colors={['rgba(11,12,16,0.55)', 'rgba(11,12,16,0)', palettes.dark.background]} locations={[0, 0.3, 0.98]} style={StyleSheet.absoluteFill} />
            </View>

            <View style={{ flex: 1, paddingTop: insets.top + space.sm, paddingHorizontal: 20, paddingBottom: insets.bottom + space.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Txt variant="bodyStrong" color={overMap.text} numberOfLines={1} style={{ flex: 1 }}>
                  {title}
                </Txt>
                <Txt variant="label" color={overMap.sub}>
                  {paused ? (rec.status === 'paused' ? t('paused') : t('autoPaused')) : lastPoint ? 'GPS' : t('locating')}
                </Txt>
              </View>

              <View style={{ marginTop: space.xl, opacity: paused ? 0.5 : 1, direction: 'ltr', alignSelf: 'flex-start' }}>
                <RollingNumber value={fmtDistance(rec.distanceM)} size={Math.min(108, W * 0.27)} color={overMap.text} />
                <Txt variant="label" color={overMap.sub}>
                  {found ? `${t('km')} ${t('ofKm', { km: fmtKm(found.session.template.totalKm) })}` : t('km')}
                </Txt>
              </View>

              {lap ? (
                <Animated.View key={lap.km} entering={reduce ? undefined : FadeInUp.duration(motion.base)} exiting={reduce ? undefined : FadeOutUp.duration(motion.base)} style={{ position: 'absolute', top: insets.top + 40, left: 20, right: 20, zIndex: 5 }}>
                  <GlassChip>
                    <Figure size={17} color={overMap.text}>{`KM ${lap.km} · ${fmtPace(lap.seconds)} /km`}</Figure>
                  </GlassChip>
                </Animated.View>
              ) : null}

              <ScrollView style={{ flex: 1, marginTop: space.lg }} contentContainerStyle={{ gap: 10, paddingBottom: space.md }} showsVerticalScrollIndicator={false}>
                <GlassCard style={{ flexDirection: 'row', paddingVertical: 14, paddingHorizontal: 0, direction: 'ltr' }}>
                  <StatCell value={fmtDuration(rec.movingMs / 1000)} label={t('time')} />
                  <StatCell value={fmtPace(rec.currentPaceSecPerKm)} label={t('pace')} divided />
                  <StatCell value={climb ? `${climb.ascentM} m` : fmtPace(avgPace)} label={climb ? t('climb') : t('avgPace')} />
                </GlassCard>

                {target ? (
                  <GlassCard style={{ paddingVertical: 14 }}>
                    <PaceGauge pace={rec.currentPaceSecPerKm} target={target} t={t} />
                  </GlassCard>
                ) : null}

                {seg && rec.segments.length > 1 ? (
                  <GlassCard style={{ paddingVertical: 14 }}>
                    <SegmentLine seg={seg} next={nextSeg} done={rec.segmentDistanceM} index={rec.segmentIndex} total={rec.segments.length} t={t} />
                  </GlassCard>
                ) : null}

                <GlassCard style={{ paddingVertical: 6 }}>
                  {recent.map((sp) => (
                    <View key={sp.km} style={styles.kmRow}>
                      <Figure size={15} weight="medium" color={palettes.dark.muted} style={{ width: 34 }}>
                        {sp.km}
                      </Figure>
                      <Figure size={15} color={palettes.dark.text} style={{ flex: 1 }}>
                        {`${fmtPace(sp.seconds)} /km`}
                      </Figure>
                    </View>
                  ))}
                  <View style={[styles.kmRow, { borderTopWidth: recent.length ? 1 : 0 }]}>
                    <Figure size={15} color={palettes.dark.signal} style={{ width: 34 }}>
                      {kmNow}
                    </Figure>
                    <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                      <View style={{ width: `${kmShare * 100}%`, height: 4, borderRadius: 2, backgroundColor: palettes.dark.signalFill }} />
                    </View>
                  </View>
                </GlassCard>

                {foregroundOnly ? (
                  <Txt variant="label" color={overMap.sub} center>
                    {t('foregroundOnly')}
                  </Txt>
                ) : null}
              </ScrollView>

              <View style={{ flexDirection: 'row', gap: 10, direction: 'ltr' }}>
                {rec.status === 'paused' ? (
                  <>
                    <View style={{ flex: 1 }}>
                      <HoldToStart tone="neutral" label={t('holdToFinish')} holdingLabel={t('keepHolding')} onStart={onFinish} />
                    </View>
                    <GlassPill label={t('resume')} icon="play.fill" onPress={resumeRun} style={{ flex: 1 }} />
                  </>
                ) : (
                  <GlassPill label={t('pause')} icon="pause.fill" onPress={pauseRun} style={{ flex: 1 }} />
                )}
              </View>
            </View>
          </Animated.View>
        </ThemeProvider>
      ) : null}
    </View>
  );
}

function StatCell({ value, label, divided }: { value: string; label: string; divided?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', borderLeftWidth: divided ? 1 : 0, borderRightWidth: divided ? 1 : 0, borderColor: palettes.dark.hairline }}>
      <Figure size={24} color={palettes.dark.text}>
        {value}
      </Figure>
      <Txt variant="label" color={palettes.dark.muted}>
        {label}
      </Txt>
    </View>
  );
}

/**
 * Where the current pace sits against the range for this stretch. The band in
 * the middle is the target; the marker glides there. Faster is to the right.
 */
function PaceGauge({ pace, target, t }: { pace: number | null; target: PaceRange; t: T }) {
  const width = W - 20 * 2 - space.lg * 2;
  const span = Math.max(20, target.slow - target.fast);
  const lo = target.slow + span; // slowest shown, far left
  const hi = target.fast - span; // fastest shown, far right
  const k = pace ? Math.max(0, Math.min(1, (lo - pace) / (lo - hi))) : 0.5;
  const x = useSharedValue(k * width);
  useEffect(() => {
    x.set(withTiming(k * width, { duration: 600, easing: Easing.out(Easing.cubic) }));
  }, [k, width, x]);
  const marker = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() - 4 }] }));
  const state = !pace ? null : pace < target.fast ? 'tooFast' : pace > target.slow ? 'tooSlow' : 'inZone';
  return (
    <View style={{ width, direction: 'ltr' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
        <Txt variant="bodyStrong" color={palettes.dark.text}>
          {t('pace')}
        </Txt>
        <Txt variant="label" color={state === 'inZone' ? palettes.dark.signal : palettes.dark.warn}>
          {state ? t(state) : ''}
        </Txt>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)' }}>
        <View style={{ position: 'absolute', left: width / 3, width: width / 3, height: 8, borderRadius: 4, backgroundColor: 'rgba(123,155,255,0.6)' }} />
      </View>
      <Animated.View style={[{ position: 'absolute', top: 30, width: 8, height: 20, borderRadius: 4, backgroundColor: '#FFFFFF', opacity: pace ? 1 : 0 }, marker]} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
        <Figure size={12} weight="medium" color={palettes.dark.muted}>
          {fmtPace(target.slow)}
        </Figure>
        <Figure size={12} weight="medium" color={palettes.dark.muted}>
          {fmtPace(target.fast)}
        </Figure>
      </View>
    </View>
  );
}

/** Now and next, for guided sessions: "Tempo 2 of 5 · 600 m left". */
function SegmentLine({ seg, next, done, index, total, t }: { seg: Segment; next?: Segment; done: number; index: number; total: number; t: T }) {
  const state = getState();
  const zones = state.plan ? currentZones(state.plan) : null;
  const range = zones ? zoneRange(seg.zone, zones) : null;
  const leftM = Math.max(0, seg.distanceM - done);
  const fraction = seg.distanceM > 0 ? Math.min(1, done / seg.distanceM) : 0;
  const text = palettes.dark.text;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Txt variant="heading" color={zoneColor[seg.zone]}>
          {t(`zone_${seg.zone}` as StringKey)}
        </Txt>
        <Figure size={17} weight="medium" color={text}>
          {range ? `${fmtPace(range.fast)}–${fmtPace(range.slow)}` : ''}
        </Figure>
      </View>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.12)', direction: 'ltr', overflow: 'hidden' }}>
        <View style={{ height: 4, width: `${fraction * 100}%`, backgroundColor: zoneColor[seg.zone] }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt variant="label" color={palettes.dark.muted}>
          {`${t('segmentOf', { i: index + 1, n: total })} · ${t('left', { dist: fmtMetres(Math.round(leftM / 10) * 10, t) })}`}
        </Txt>
        {next ? (
          <Txt variant="label" color={palettes.dark.muted}>
            {`${t('next')}: ${t(`zone_${next.zone}` as StringKey)} ${fmtMetres(next.distanceM, t)}`}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  kmRow: { flexDirection: 'row', alignItems: 'center', minHeight: 38, borderColor: palettes.dark.hairline },
});
