import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Figure, Txt, useTheme } from '@/design/theme';
import { live, motion, space, type as typeScale } from '@/design/tokens';
import type { Segment } from '@/domain/types';
import { fmtDistance, fmtDuration, fmtMetres, fmtPace, makeT, zoneRange, type StringKey, type T } from '@/i18n';
import { currentZones } from '@/plan';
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
 * the screen, counts 3-2-1 inside itself, and the figures settle into place.
 * One fixed appearance; it ignores the phone's theme so it reads at a glance.
 */
export default function LiveScreen() {
  const { lang } = useTheme();
  const t = makeT(lang);
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const { sessionId } = useLocalSearchParams<{ sessionId?: string }>();
  const rec = useRecorder();

  const [stage, setStage] = useState<Stage>(reduce ? 'count' : 'flood');
  const [count, setCount] = useState(3);
  const [foregroundOnly, setForegroundOnly] = useState(false);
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

  const onFinish = async () => {
    await finishRun();
    router.replace({ pathname: '/summary/[id]', params: { id: 'pending', sessionId: sessionId ?? '' } });
  };

  const paused = rec.status === 'paused' || rec.autoPaused;
  const seg = rec.segments[rec.segmentIndex];
  const nextSeg = rec.segments[rec.segmentIndex + 1];
  const avgPace = rec.distanceM > 20 ? rec.movingMs / 1000 / (rec.distanceM / 1000) : null;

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
        <Animated.View
          entering={reduce ? undefined : FadeInDown.duration(motion.slow).springify().damping(18)}
          style={{ flex: 1, paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg, paddingHorizontal: space.xl }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', direction: 'ltr' }}>
            <LiveStat value={fmtPace(rec.currentPaceSecPerKm)} label={t('pace')} />
            <LiveStat value={fmtPace(avgPace)} label={t('avgPace')} align="center" />
            <LiveStat value={fmtDuration(rec.movingMs / 1000)} label={t('time')} align="flex-end" />
          </View>

          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <Figure size={typeScale.hero * 1.2} color={live.text} adjustsFontSizeToFit numberOfLines={1}>
              {fmtDistance(rec.distanceM)}
            </Figure>
            <Txt variant="heading" color={live.text} style={{ opacity: 0.9 }}>
              {t('km')}
            </Txt>
            {paused ? (
              <Txt variant="bodyStrong" color={live.text} style={{ marginTop: space.lg }}>
                {rec.status === 'paused' ? t('paused') : t('autoPaused')}
              </Txt>
            ) : null}
          </View>

          {seg && rec.segments.length > 1 ? (
            <SegmentLine seg={seg} next={nextSeg} done={rec.segmentDistanceM} index={rec.segmentIndex} total={rec.segments.length} t={t} />
          ) : null}
          {foregroundOnly ? (
            <Txt variant="label" color={live.text} center style={{ marginBottom: space.md }}>
              {t('foregroundOnly')}
            </Txt>
          ) : null}

          <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: space.xxl, minHeight: 116, direction: 'ltr' }}>
            {rec.status === 'paused' ? (
              <>
                <HoldToFinish label={t('holdToFinish')} onDone={onFinish} />
                <RoundControl label={t('resume')} icon="play.fill" onPress={resumeRun} showLabel />
              </>
            ) : (
              <RoundControl label={t('pause')} icon="pause.fill" onPress={pauseRun} />
            )}
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

function LiveStat({ value, label, align = 'flex-start' }: { value: string; label: string; align?: 'flex-start' | 'center' | 'flex-end' }) {
  return (
    <View style={{ alignItems: align, minWidth: 96 }}>
      <Figure size={30} color={live.text}>
        {value}
      </Figure>
      <Txt variant="micro" color={live.text} style={{ textTransform: 'uppercase', marginTop: 2 }}>
        {label}
      </Txt>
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
  return (
    <View style={{ marginBottom: space.xl, gap: space.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Txt variant="title" color={live.text}>
          {t(`zone_${seg.zone}` as StringKey)}
        </Txt>
        <Figure size={typeScale.heading} weight="medium" color={live.text}>
          {range ? `${fmtPace(range.fast)}–${fmtPace(range.slow)}` : ''}
        </Figure>
      </View>
      <View style={{ height: 4, backgroundColor: live.dim, direction: 'ltr' }}>
        <View style={{ height: 4, width: `${fraction * 100}%`, backgroundColor: live.text }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt variant="label" color={live.text}>
          {`${t('segmentOf', { i: index + 1, n: total })} · ${t('left', { dist: fmtMetres(Math.round(leftM / 10) * 10, t) })}`}
        </Txt>
        {next ? (
          <Txt variant="label" color={live.text}>
            {`${t('next')}: ${t(`zone_${next.zone}` as StringKey)} ${fmtMetres(next.distanceM, t)}`}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

function RoundControl({ label, icon, onPress, showLabel }: { label: string; icon: SFSymbol; onPress: () => void; showLabel?: boolean }) {
  return (
    <View style={{ alignItems: 'center', gap: space.sm }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: live.text, alignItems: 'center', justifyContent: 'center' }}>
        <SymbolView name={icon} size={30} tintColor={live.background} />
      </Pressable>
      {showLabel ? (
        <Txt variant="micro" color={live.text}>
          {label}
        </Txt>
      ) : null}
    </View>
  );
}

/** Finishing takes a deliberate hold, so a sweaty thumb cannot end a run by accident. */
function HoldToFinish({ label, onDone }: { label: string; onDone: () => void }) {
  const fill = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: fill.value }] }));
  return (
    <View style={{ alignItems: 'center', gap: space.sm }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPressIn={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          fill.set(
            withTiming(1, { duration: 900, easing: Easing.linear }, (finished) => {
              if (finished) runOnJS(onDone)();
            }),
          );
        }}
        onPressOut={() => {
          if (fill.get() < 1) fill.set(withSpring(0, motion.spring));
        }}
        style={{ width: 88, height: 88, borderRadius: 44, borderWidth: 2, borderColor: live.text, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <Animated.View style={[{ position: 'absolute', width: 88, height: 88, borderRadius: 44, backgroundColor: live.text }, style]} />
        <View style={{ width: 22, height: 22, backgroundColor: live.countdownBackground, borderRadius: 2 }} />
      </Pressable>
      <Txt variant="micro" color={live.text}>
        {label}
      </Txt>
    </View>
  );
}

