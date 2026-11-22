import type { Segment, SegmentKind, SessionKind, SessionTemplate, Zone } from '@/domain/types';

const metres = (km: number) => Math.round(km * 1000);
const seg = (kind: SegmentKind, zone: Zone, distanceM: number): Segment => ({ kind, zone, distanceM });
const sum = (segs: Segment[]) => segs.reduce((a, s) => a + s.distanceM, 0);

/** Floors to 0.1 km, so a reduced session is never longer than the exact figure. */
export const floorTenth = (km: number) => Math.floor(km * 10 + 1e-9) / 10;

export function easyRun(km: number, strides = false, zone: Zone = 'easy', kind: SessionKind = 'easy'): SessionTemplate {
  return { kind, totalKm: km, segments: [seg('easy', zone, metres(km))], strides };
}

/** A long run, optionally ending with a faster finish of `finishKm` in `zone`. */
export function longRun(km: number, finish?: { km: number; zone: Zone }): SessionTemplate {
  if (!finish) return easyRun(km, false, 'easy', 'long');
  const finishM = metres(finish.km);
  return {
    kind: 'long',
    totalKm: km,
    segments: [seg('easy', 'easy', metres(km) - finishM), seg('finish', finish.zone, finishM)],
    strides: false,
    fastFinish: { distanceM: finishM, zone: finish.zone },
  };
}

/** 1000 m warm-up, reps with jogs between them only, then a cooldown that reaches the total. */
export function qualityRun(totalKm: number, count: number, repM: number, jogM: number, zone: Zone): SessionTemplate {
  const segments: Segment[] = [seg('warmup', 'easy', 1000)];
  for (let i = 0; i < count; i++) {
    segments.push(seg('rep', zone, repM));
    if (i < count - 1) segments.push(seg('jog', 'easy', jogM));
  }
  const cooldown = metres(totalKm) - sum(segments);
  if (cooldown < 300) throw new Error(`quality session of ${totalKm} km leaves only ${cooldown} m of cooldown`);
  segments.push(seg('cooldown', 'easy', cooldown));
  return { kind: 'quality', totalKm, segments, strides: false, reps: { count, distanceM: repM, jogM, zone } };
}

export function benchmarkRun(totalKm: number, timedKm: number): SessionTemplate {
  return {
    kind: 'benchmark',
    totalKm,
    segments: [seg('warmup', 'easy', 1000), seg('timed', 'timed', metres(timedKm))],
    strides: false,
    timedKm,
  };
}

export function timeTrialRun(km = 10): SessionTemplate {
  return { kind: 'timeTrial', totalKm: km, segments: [seg('timed', 'timed', metres(km))], strides: false, timedKm: km };
}

export const STRENGTH: SessionTemplate = { kind: 'strength', totalKm: 0, segments: [], strides: false };

const QUALITY_ZONES: Zone[] = ['steady', 'tempo', 'goal', 'fiveK'];

/**
 * True for a benchmark, a time trial, or any run with steady, tempo, goal-pace or 5K-pace
 * running. Strides do not count. (The Phase 4 faster-finish exemption is applied by the
 * caller, which knows the phase.)
 */
export function isQualitySession(t: SessionTemplate): boolean {
  if (t.kind === 'benchmark' || t.kind === 'timeTrial') return true;
  return t.segments.some((s) => QUALITY_ZONES.includes(s.zone));
}

/** An easy run of `km`, keeping the session's slot kind. Null for sessions that cannot be made easy. */
export function toEasy(t: SessionTemplate, km = t.totalKm): SessionTemplate | null {
  if (t.kind === 'benchmark' || t.kind === 'timeTrial' || t.kind === 'strength') return null;
  const kind: SessionKind = t.kind === 'long' ? 'long' : t.kind === 'bonus' ? 'bonus' : 'easy';
  return easyRun(km, t.strides, 'easy', kind);
}

/** Resizes a session to `km`, keeping its shape where it still fits. Null when it cannot. */
export function resized(t: SessionTemplate, km: number): SessionTemplate | null {
  if (!(km > 0)) return null;
  if (t.kind === 'benchmark' || t.kind === 'timeTrial' || t.kind === 'strength') return null;
  if (t.kind === 'quality' && t.reps) {
    const r = t.reps;
    try {
      return qualityRun(km, r.count, r.distanceM, r.jogM, r.zone);
    } catch {
      return null;
    }
  }
  if (t.fastFinish) {
    const finishKm = t.fastFinish.distanceM / 1000;
    if (km - finishKm >= 0.5) return longRun(km, { km: finishKm, zone: t.fastFinish.zone });
    return easyRun(km, false, 'easy', 'long');
  }
  return toEasy(t, km);
}

/** A lighter version: 25% less distance, no quality, no faster finish. Benchmarks and time trials stay. */
export function lighterSession(t: SessionTemplate): SessionTemplate {
  if (t.kind === 'benchmark' || t.kind === 'timeTrial' || t.kind === 'strength') return t;
  const km = floorTenth(t.totalKm * 0.75);
  return toEasy(t, km) ?? t;
}
