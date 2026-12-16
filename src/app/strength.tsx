import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import { StatusBar } from 'expo-status-bar';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useEffect, useReducer, useRef } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass } from '@/design/gfx/Glass';
import { Ring } from '@/design/gfx/Ring';
import { RollingNumber } from '@/design/gfx/RollingNumber';
import { TrackField } from '@/design/gfx/TrackField';
import { Figure, Txt, useTheme } from '@/design/theme';
import { hero, space, type as typeScale, zoneColor } from '@/design/tokens';
import type { RunRecord } from '@/domain/types';
import { fmtDuration, makeT, type StringKey, type T } from '@/i18n';
import { actions, getState } from '@/state/store';
import { initialStrength, reduceStrength, ROUTINE, totalSeconds, type Exercise } from '@/strength';

const KEEP_AWAKE = 'trainer-strength';

function exerciseDetail(e: Exercise, t: T): string {
  if (e.holdSeconds) return t('holdFor', { n: e.holdSeconds });
  if (e.perSide) return t('repsPerSide', { n: e.reps ?? 0 });
  return t('reps', { n: e.reps ?? 0 });
}

/** A strength session saved as done. It has no distance; it marks the optional session and counts for consistency. */
function strengthRecord(sessionId: string | undefined, elapsedMs: number, today: string): RunRecord {
  const now = Date.now();
  const seconds = Math.round(elapsedMs / 1000);
  return {
    id: `run-${now}`,
    startedAt: now - elapsedMs,
    endedAt: now,
    date: today,
    sessionId,
    kind: 'strength',
    distanceM: 0,
    movingSeconds: seconds,
    avgPaceSecPerKm: 0,
    splits: [],
    manual: true,
  };
}

/**
 * The guided strength session: two rounds of five exercises, timed, with a
 * voice and a tap in the hand at every change. One ring, one name, one number.
 */
export default function StrengthScreen() {
  const { lang } = useTheme();
  const t = makeT(lang);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const { sessionId } = useLocalSearchParams<{ sessionId?: string }>();
  const [state, dispatch] = useReducer(reduceStrength, undefined, initialStrength);
  const lastTick = useRef(0);

  // The clock. Ticks carry real elapsed time, so a stalled timer never loses seconds.
  useEffect(() => {
    if (state.phase === 'idle' || state.phase === 'done' || state.paused) return;
    lastTick.current = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      dispatch({ type: 'tick', dtMs: now - lastTick.current });
      lastTick.current = now;
    }, 100);
    return () => clearInterval(id);
  }, [state.phase, state.paused]);

  useEffect(() => {
    activateKeepAwakeAsync(KEEP_AWAKE).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE).catch(() => {});
      Speech.stop();
    };
  }, []);

  // Say and feel each change.
  useEffect(() => {
    const say = (text: string) => Speech.speak(text, { language: lang === 'he' ? 'he-IL' : 'en-US' });
    for (const cue of state.cues) {
      if (cue.type === 'start') {
        const e = ROUTINE.exercises[cue.exerciseIndex];
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        say(`${t(`ex_${e.id}` as StringKey)}. ${exerciseDetail(e, t)}`);
      } else if (cue.type === 'rest') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        say(`${t('restNow')}. ${t('nextUp', { what: t(`ex_${ROUTINE.exercises[cue.nextExerciseIndex].id}` as StringKey) })}`);
      } else if (cue.type === 'countdown') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        say(t('strengthDone'));
      }
    }
  }, [state.cues, lang, t]);

  const exercise = ROUTINE.exercises[state.exerciseIndex];
  const resting = state.phase === 'rest' || state.phase === 'roundRest';
  const nextIndex = state.phase === 'roundRest' ? 0 : Math.min(ROUTINE.exercises.length - 1, state.exerciseIndex + 1);
  const upNext = resting ? ROUTINE.exercises[nextIndex] : null;
  const progress = state.phaseTotalMs > 0 ? 1 - state.remainingMs / state.phaseTotalMs : 0;
  const seconds = Math.ceil(state.remainingMs / 1000);
  const tint = state.phase === 'work' ? zoneColor.tempo : state.phase === 'done' ? zoneColor.steady : hero.cobalt;
  const total = totalSeconds();

  const close = () => router.back();
  const save = () => {
    actions.saveRun(strengthRecord(sessionId || undefined, state.elapsedMs, getState().today), []);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: hero.ink }}>
      <StatusBar style="light" />
      <TrackField width={width} height={height} tint={tint} energy={state.phase === 'work' ? 0.8 : 0.25} />

      <View style={{ flex: 1, paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.lg, paddingHorizontal: space.xl }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('close')} onPress={close} hitSlop={10}>
            <Glass interactive style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}>
              <SymbolView name="xmark" size={16} tintColor={hero.text} />
            </Glass>
          </Pressable>
          <Txt variant="micro" color={hero.muted} style={{ fontWeight: '600' }}>
            {state.phase === 'idle' ? t('strengthTitle') : t('round', { n: state.round, total: ROUTINE.rounds })}
          </Txt>
          <Figure size={typeScale.label} weight="medium" color={hero.muted}>
            {fmtDuration(state.elapsedMs / 1000)} / {fmtDuration(total)}
          </Figure>
        </View>

        {/* Where we are in the round: one mark per exercise. */}
        <View style={{ flexDirection: 'row', gap: 6, marginTop: space.lg, direction: 'ltr' }}>
          {ROUTINE.exercises.map((e, i) => {
            const past = state.phase === 'done' || i < state.exerciseIndex || (i === state.exerciseIndex && resting);
            const now = i === state.exerciseIndex && state.phase === 'work';
            return <View key={e.id} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: past ? hero.text : now ? zoneColor.tempo : hero.faint }} />;
          })}
        </View>

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xl }}>
          {state.phase === 'idle' ? (
            <Idle t={t} />
          ) : state.phase === 'done' ? (
            <Animated.View entering={reduce ? undefined : FadeIn.duration(400)} style={{ alignItems: 'center', gap: space.lg }}>
              <SymbolView name="checkmark.circle.fill" size={96} tintColor={zoneColor.steady} />
              <Txt variant="title" color={hero.text} center>
                {t('strengthDone')}
              </Txt>
            </Animated.View>
          ) : (
            <>
              <Ring size={Math.min(width - 96, 300)} stroke={14} progress={progress} track={hero.faint} from={tint} to="#FFFFFF">
                <View style={{ alignItems: 'center' }}>
                  <RollingNumber value={String(seconds)} size={104} color={hero.text} />
                  <Txt variant="micro" color={hero.muted} style={{ fontWeight: '600' }}>
                    {state.phase === 'prepare' ? t('getReady') : resting ? t('restNow') : exerciseDetail(exercise, t)}
                  </Txt>
                </View>
              </Ring>
              <Animated.View key={`${state.phase}-${state.exerciseIndex}-${state.round}`} entering={reduce ? undefined : FadeInDown.duration(300)} style={{ alignItems: 'center', gap: 4 }}>
                <Txt variant="title" color={hero.text} center style={{ fontSize: 34, lineHeight: 40 }}>
                  {resting && upNext ? t('nextUp', { what: t(`ex_${upNext.id}` as StringKey) }) : t(`ex_${exercise.id}` as StringKey)}
                </Txt>
                {resting && upNext ? <Txt color={hero.muted}>{exerciseDetail(upNext, t)}</Txt> : null}
              </Animated.View>
            </>
          )}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.xl, minHeight: 96, direction: 'ltr' }}>
          {state.phase === 'idle' ? (
            <BigButton label={t('beginStrength')} onPress={() => dispatch({ type: 'begin' })} />
          ) : state.phase === 'done' ? (
            <BigButton label={t('saveSession')} onPress={save} />
          ) : (
            <>
              <RoundButton icon="backward.end.fill" label={t('back')} onPress={() => dispatch({ type: 'back' })} />
              <RoundButton
                icon={state.paused ? 'play.fill' : 'pause.fill'}
                label={state.paused ? t('resume') : t('pause')}
                onPress={() => dispatch({ type: state.paused ? 'resume' : 'pause' })}
                primary
              />
              <RoundButton icon="forward.end.fill" label={t('skip')} onPress={() => dispatch({ type: 'skip' })} />
            </>
          )}
        </View>
      </View>
    </View>
  );
}

function Idle({ t }: { t: T }) {
  const reduce = useReducedMotion();
  return (
    <View style={{ alignSelf: 'stretch', gap: space.md }}>
      <Txt variant="title" color={hero.text} style={{ fontSize: 34, lineHeight: 40 }}>
        {t('strengthTitle')}
      </Txt>
      <Txt color={hero.muted}>{`${t('roundsTotal', { n: ROUTINE.rounds })} · ${fmtDuration(totalSeconds())}`}</Txt>
      {ROUTINE.exercises.map((e, i) => (
        <Animated.View key={e.id} entering={reduce ? undefined : FadeInDown.delay(120 + i * 70).duration(360)}>
          <Glass style={{ borderRadius: 16, paddingHorizontal: space.lg, height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt variant="bodyStrong" color={hero.text}>
              {t(`ex_${e.id}` as StringKey)}
            </Txt>
            <Txt color={hero.muted}>{exerciseDetail(e, t)}</Txt>
          </Glass>
        </Animated.View>
      ))}
    </View>
  );
}

function BigButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { font } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        onPress();
      }}
      style={{ alignSelf: 'stretch', flex: 1, height: 64, borderRadius: 32, backgroundColor: hero.cobalt, alignItems: 'center', justifyContent: 'center', shadowColor: hero.electric, shadowOpacity: 0.8, shadowRadius: 24, shadowOffset: { width: 0, height: 0 } }}>
      <Txt style={{ fontFamily: font.heading, fontSize: 18, letterSpacing: 1 }} color="#FFFFFF">
        {label}
      </Txt>
    </Pressable>
  );
}

function RoundButton({ icon, label, onPress, primary }: { icon: SFSymbol; label: string; onPress: () => void; primary?: boolean }) {
  const size = primary ? 88 : 60;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}>
      {primary ? (
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: hero.text, alignItems: 'center', justifyContent: 'center' }}>
          <SymbolView name={icon} size={30} tintColor={hero.ink} />
        </View>
      ) : (
        <Glass interactive style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
          <SymbolView name={icon} size={20} tintColor={hero.text} />
        </Glass>
      )}
    </Pressable>
  );
}
