/**
 * Phone glue for a run: GPS in, recorder state out, cues spoken and felt.
 * All run maths lives in the pure recorder (src/run); this file only feeds it.
 */
import { setAudioModeAsync, setIsAudioActiveAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Location from 'expo-location';
import * as Speech from 'expo-speech';
import * as TaskManager from 'expo-task-manager';
import { useSyncExternalStore } from 'react';

import type { Cue, Lang, RecorderState, RunPoint, Segment } from '@/domain/types';
import { fmtMetres, fmtPace, makeT, type StringKey } from '@/i18n';
import { initialRecorder, reduceRecorder } from '@/run';

const TASK = 'trainer-run-location';
const KEEP_AWAKE_TAG = 'trainer-run';

export type TrackingMode = 'background' | 'foreground' | 'off';

let rec: RecorderState = initialRecorder();
let mode: TrackingMode = 'off';
let lang: Lang = 'en';
let ticker: ReturnType<typeof setInterval> | null = null;
let watch: Location.LocationSubscription | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

let speaking = 0;

/**
 * Speech goes through the app's audio session, which is set up so that music in
 * another app dips for the cue and comes back after it, the ring switch does
 * not silence it, and it still plays with the screen locked.
 */
function prepareCueAudio() {
  return setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers', shouldPlayInBackground: true }).catch(() => {});
}

function speak(text: string) {
  speaking += 1;
  const done = () => {
    speaking = Math.max(0, speaking - 1);
    // Releasing the session is what lets the music return to full volume.
    if (speaking === 0) setIsAudioActiveAsync(false).catch(() => {});
  };
  setIsAudioActiveAsync(true)
    .catch(() => {})
    .finally(() => {
      Speech.speak(text, { language: lang === 'he' ? 'he-IL' : 'en-US', rate: 1.0, onDone: done, onStopped: done, onError: done });
    });
}

function handleCues(cues: Cue[]) {
  if (cues.length === 0) return;
  const t = makeT(lang);
  for (const cue of cues) {
    switch (cue.type) {
      case 'km':
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        speak(t('sayKm', { km: cue.km, pace: fmtPace(cue.splitSeconds).replace(':', ' ') }));
        break;
      case 'segment':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        speak(t('saySegment', { what: t(`zone_${cue.segment.zone}` as StringKey), dist: fmtMetres(cue.segment.distanceM, t) }));
        break;
      case 'easeOff':
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        speak(t('sayEaseOff'));
        break;
      case 'sessionDone':
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        speak(t('sayDone'));
        break;
    }
  }
}

function dispatch(event: Parameters<typeof reduceRecorder>[1]) {
  rec = reduceRecorder(rec, event);
  handleCues(rec.cues);
  emit();
}

function onLocation(loc: Location.LocationObject) {
  if (rec.status !== 'running' && rec.status !== 'paused') return;
  const point: RunPoint = {
    t: loc.timestamp,
    lat: loc.coords.latitude,
    lon: loc.coords.longitude,
    acc: loc.coords.accuracy ?? 999,
  };
  // iOS marks an unusable altitude with a negative vertical accuracy.
  const vertical = loc.coords.altitudeAccuracy;
  if (typeof loc.coords.altitude === 'number' && (vertical == null || vertical >= 0)) point.alt = loc.coords.altitude;
  // The interval timer does not fire while the app is in the background, but
  // location callbacks do. Advance the clock from the fix itself first.
  dispatch({ type: 'tick', t: point.t });
  dispatch({ type: 'point', point });
}

// Must be defined at module load, before any screen mounts.
TaskManager.defineTask(TASK, async ({ data, error }) => {
  if (error || !data) return;
  const { locations } = data as { locations?: Location.LocationObject[] };
  for (const loc of locations ?? []) onLocation(loc);
});

export async function locationPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  const p = await Location.getForegroundPermissionsAsync();
  return p.status === 'granted' ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
}

/** Asked at the first tap on Start, never in onboarding. "While Using the App" only. */
export async function requestLocation(): Promise<boolean> {
  const p = await Location.requestForegroundPermissionsAsync();
  return p.status === 'granted';
}

const options: Location.LocationTaskOptions = {
  accuracy: Location.Accuracy.BestForNavigation,
  activityType: Location.ActivityType.Fitness,
  distanceInterval: 2,
  timeInterval: 1000,
  pausesUpdatesAutomatically: false,
  showsBackgroundLocationIndicator: true,
};

export async function startRun(input: { segments: Segment[]; easeOffFasterThan?: number; lang: Lang }): Promise<TrackingMode> {
  lang = input.lang;
  rec = reduceRecorder(initialRecorder(), {
    type: 'start',
    t: Date.now(),
    segments: input.segments,
    easeOffFasterThan: input.easeOffFasterThan,
  });
  emit();

  try {
    await Location.startLocationUpdatesAsync(TASK, options);
    mode = 'background';
  } catch {
    // Background updates were refused. Track while the app stays open.
    watch = await Location.watchPositionAsync(options, onLocation);
    mode = 'foreground';
  }
  await prepareCueAudio();
  ticker = setInterval(() => dispatch({ type: 'tick', t: Date.now() }), 1000);
  activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  speak(makeT(lang)('sayStart'));
  emit();
  return mode;
}

export function pauseRun() {
  dispatch({ type: 'pause', t: Date.now() });
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

export function resumeRun() {
  dispatch({ type: 'resume', t: Date.now() });
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

async function stopUpdates() {
  if (ticker) clearInterval(ticker);
  ticker = null;
  watch?.remove();
  watch = null;
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
  } catch {
    // already stopped
  }
  deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
  mode = 'off';
}

/** Ends the run and returns the final recorder state. */
export async function finishRun(): Promise<RecorderState> {
  dispatch({ type: 'finish', t: Date.now() });
  await stopUpdates();
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  emit();
  return rec;
}

/** Throws the current run away without saving. */
export async function discardRun() {
  await stopUpdates();
  rec = initialRecorder();
  emit();
}

export function getRecorder(): RecorderState {
  return rec;
}

export function getTrackingMode(): TrackingMode {
  return mode;
}

export function useRecorder(): RecorderState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => rec,
  );
}
