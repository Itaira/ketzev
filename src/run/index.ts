/**
 * Run recorder: pure maths and a pure reducer. No phone APIs. The caller feeds it
 * GPS fixes and clock ticks and speaks the cues it returns.
 */
import { elevationStats } from './elevation';
import type { Cue, RecorderEvent, RecorderState, RunPoint, RunRecord, Split } from '@/domain/types';

const MAX_ACCURACY_M = 30;
const MAX_SPEED_MPS = 8;
const MIN_MOVE_M = 3;
const STILL_SPEED_MPS = 0.5;
const AUTO_PAUSE_MS = 10_000;
const PACE_WINDOW_MS = 15_000;
const EASE_OFF_AFTER_MS = 60_000;
const EASE_OFF_EVERY_MS = 180_000;
const PARTIAL_SPLIT_MIN_M = 50;
const EARTH_RADIUS_M = 6_371_000;

/** Working data the reducer needs between events. Carried on the state, invisible to callers. */
interface Internal {
  lastT: number;
  /** Last time the runner moved at or above walking-still speed. */
  lastMoveT: number;
  /** The next accepted point becomes the anchor and adds no distance. */
  reanchor: boolean;
  /** Moving ms at the start of the current km. */
  kmStartMovingMs: number;
  /** Recent samples for the pace window. */
  samples: { t: number; dist: number; mov: number }[];
  fastSinceT: number | null;
  lastEaseT: number | null;
  sessionDone: boolean;
}

type Rec = RecorderState & { _i: Internal };

export function haversineM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

function freshInternal(t: number): Internal {
  return {
    lastT: t,
    lastMoveT: t,
    reanchor: true,
    kmStartMovingMs: 0,
    samples: [],
    fastSinceT: null,
    lastEaseT: null,
    sessionDone: false,
  };
}

export function initialRecorder(): RecorderState {
  const s: Rec = {
    status: 'idle',
    startedAt: 0,
    endedAt: 0,
    distanceM: 0,
    movingMs: 0,
    currentPaceSecPerKm: null,
    splits: [],
    points: [],
    segments: [],
    segmentIndex: 0,
    segmentDistanceM: 0,
    timedDistanceM: 0,
    timedMs: 0,
    autoPaused: false,
    cues: [],
    _i: freshInternal(0),
  };
  return s;
}

function clone(state: RecorderState): Rec {
  const prev = state as Rec;
  const i = prev._i ?? freshInternal(prev.startedAt);
  return { ...prev, cues: [], _i: { ...i, samples: [...i.samples] } };
}

/** Moves the clock. Returns the moving milliseconds this added. */
function advance(n: Rec, t: number): number {
  const i = n._i;
  const dt = Math.max(0, t - i.lastT);
  i.lastT = Math.max(i.lastT, t);
  if (n.status === 'running' && !n.autoPaused) {
    n.movingMs += dt;
    return dt;
  }
  return 0;
}

function inTimedSegment(n: Rec): boolean {
  const seg = n.segments[n.segmentIndex];
  return !!seg && seg.kind === 'timed' && !n._i.sessionDone && n.segmentDistanceM < seg.distanceM;
}

/** Adds d metres that were covered while dtMoving ms of moving time passed. */
function applyDistance(n: Rec, d: number, dtMoving: number): void {
  const i = n._i;
  const prevDist = n.distanceM;
  const prevMov = n.movingMs - dtMoving;
  n.distanceM += d;

  // Whole kilometres, with the crossing moment interpolated inside this step.
  while (n.distanceM >= (n.splits.length + 1) * 1000) {
    const boundary = (n.splits.length + 1) * 1000;
    const frac = d > 0 ? (boundary - prevDist) / d : 1;
    const movAt = prevMov + frac * dtMoving;
    const seconds = Math.round((movAt - i.kmStartMovingMs) / 1000);
    const split: Split = { km: n.splits.length + 1, seconds };
    n.splits = [...n.splits, split];
    n.cues.push({ type: 'km', km: split.km, splitSeconds: seconds });
    i.kmStartMovingMs = movAt;
  }

  // Segments.
  let remain = d;
  while (remain > 0 && n.segmentIndex < n.segments.length && !i.sessionDone) {
    const seg = n.segments[n.segmentIndex];
    const room = Math.max(0, seg.distanceM - n.segmentDistanceM);
    const take = Math.min(remain, room);
    n.segmentDistanceM += take;
    if (seg.kind === 'timed' && take > 0) {
      n.timedDistanceM += take;
      n.timedMs += (dtMoving * take) / d;
    }
    remain -= take;
    if (n.segmentDistanceM >= seg.distanceM - 1e-9) {
      if (n.segmentIndex + 1 < n.segments.length) {
        n.segmentIndex += 1;
        n.segmentDistanceM = 0;
        n.cues.push({
          type: 'segment',
          index: n.segmentIndex,
          segment: n.segments[n.segmentIndex],
          of: n.segments.length,
        });
      } else {
        i.sessionDone = true;
        n.cues.push({ type: 'sessionDone' });
      }
    }
  }
}

/** Pace sample, smoothing, ease-off and auto-pause, run after every point or tick. */
function settle(n: Rec, t: number): void {
  const i = n._i;
  if (n.status !== 'running') return;

  if (!n.autoPaused && t - i.lastMoveT >= AUTO_PAUSE_MS) n.autoPaused = true;

  i.samples.push({ t, dist: n.distanceM, mov: n.movingMs });
  const cutoff = t - PACE_WINDOW_MS;
  while (i.samples.length > 1 && i.samples[1].t <= cutoff) i.samples.shift();
  const base = i.samples[0];
  const dd = n.distanceM - base.dist;
  const dm = n.movingMs - base.mov;
  // ms per metre equals seconds per km.
  n.currentPaceSecPerKm = !n.autoPaused && dd > 0 && dm > 0 ? dm / dd : null;

  const limit = n.easeOffFasterThan;
  const pace = n.currentPaceSecPerKm;
  if (limit !== undefined && pace !== null && pace < limit) {
    if (i.fastSinceT === null) i.fastSinceT = t;
    if (t - i.fastSinceT >= EASE_OFF_AFTER_MS && (i.lastEaseT === null || t - i.lastEaseT >= EASE_OFF_EVERY_MS)) {
      n.cues.push({ type: 'easeOff' });
      i.lastEaseT = t;
    }
  } else {
    i.fastSinceT = null;
  }
}

function onPoint(n: Rec, p: RunPoint): void {
  const i = n._i;
  const dtMoving = advance(n, p.t);
  let added = 0;

  if (n.status === 'running' && p.acc <= MAX_ACCURACY_M) {
    const anchor = n.points[n.points.length - 1];
    if (i.reanchor || !anchor) {
      n.points = [...n.points, p];
      i.reanchor = false;
    } else {
      const d = haversineM(anchor, p);
      if (d >= MIN_MOVE_M - 1e-6) {
        const dtS = (p.t - anchor.t) / 1000;
        const speed = dtS > 0 ? d / dtS : Infinity;
        if (speed > MAX_SPEED_MPS) {
          n.points = [...n.points, p]; // new anchor, no distance
        } else if (!(n.autoPaused && speed < STILL_SPEED_MPS)) {
          n.points = [...n.points, p];
          added = d;
          if (speed >= STILL_SPEED_MPS) {
            i.lastMoveT = p.t;
            n.autoPaused = false;
          }
        }
      }
    }
  }

  if (added > 0) applyDistance(n, added, dtMoving);
  else if (dtMoving > 0 && inTimedSegment(n)) n.timedMs += dtMoving;
  settle(n, p.t);
}

export function reduceRecorder(state: RecorderState, event: RecorderEvent): RecorderState {
  if (event.type === 'start') {
    const s = initialRecorder() as Rec;
    return {
      ...s,
      status: 'running',
      startedAt: event.t,
      segments: event.segments.map((x) => ({ ...x })),
      easeOffFasterThan: event.easeOffFasterThan,
      _i: freshInternal(event.t),
    } as Rec;
  }

  const n = clone(state);
  const i = n._i;

  switch (event.type) {
    case 'point':
      if (n.status === 'running') onPoint(n, event.point);
      break;
    case 'tick':
      if (n.status === 'running') {
        const dt = advance(n, event.t);
        if (dt > 0 && inTimedSegment(n)) n.timedMs += dt;
        settle(n, event.t);
      }
      break;
    case 'pause':
      if (n.status === 'running') {
        advance(n, event.t);
        n.status = 'paused';
        n.autoPaused = false;
        n.currentPaceSecPerKm = null;
        i.fastSinceT = null;
      }
      break;
    case 'resume':
      if (n.status === 'paused') {
        i.lastT = Math.max(i.lastT, event.t);
        i.lastMoveT = event.t;
        i.reanchor = true;
        i.samples = [];
        n.status = 'running';
      }
      break;
    case 'finish':
      if (n.status === 'running' || n.status === 'paused') {
        advance(n, event.t);
        const remaining = n.distanceM - n.splits.length * 1000;
        if (remaining >= PARTIAL_SPLIT_MIN_M) {
          n.splits = [
            ...n.splits,
            {
              km: n.splits.length + 1,
              seconds: Math.round((n.movingMs - i.kmStartMovingMs) / 1000),
              partialM: Math.round(remaining),
            },
          ];
        }
        n.status = 'finished';
        n.endedAt = event.t;
        n.autoPaused = false;
        n.currentPaceSecPerKm = null;
      }
      break;
  }
  return n;
}

function localDate(ms: number): string {
  const d = new Date(ms);
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toRunRecord(
  state: RecorderState,
  meta: { id: string; sessionId?: string; kind: RunRecord['kind'] },
): RunRecord {
  const movingSeconds = Math.round(state.movingMs / 1000);
  const km = state.distanceM / 1000;
  const avg = km > 0 ? movingSeconds / km : 0;
  const rec: RunRecord = {
    id: meta.id,
    startedAt: state.startedAt,
    endedAt: state.endedAt,
    date: localDate(state.startedAt),
    kind: meta.kind,
    distanceM: state.distanceM,
    movingSeconds,
    avgPaceSecPerKm: Number.isFinite(avg) ? avg : 0,
    splits: state.splits.map((s) => ({ ...s })),
  };
  if (meta.sessionId !== undefined) rec.sessionId = meta.sessionId;
  const climb = elevationStats(state.points);
  if (climb) {
    rec.ascentM = climb.ascentM;
    rec.descentM = climb.descentM;
  }
  const timedSeg = state.segments.find((s) => s.kind === 'timed');
  if (timedSeg && state.timedDistanceM >= timedSeg.distanceM - 0.001) {
    rec.timed = { distanceKm: timedSeg.distanceM / 1000, seconds: Math.round(state.timedMs / 1000) };
  }
  return rec;
}

export { elevationByKm, elevationProfile, elevationStats, type ElevationSample, type ElevationStats } from './elevation';
export { kmStats, type KmStat } from './kmStats';
export type { Cue };
