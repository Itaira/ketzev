/**
 * Elevation from GPS altitude. Phone altitude is noisy (several metres either
 * way), so it is smoothed over a stretch of route before anything is measured,
 * and climb is only counted once it adds up to a real change. Without both
 * steps a flat run would show tens of metres of "climb".
 */
import type { RunPoint } from '@/domain/types';

import { haversineM } from './index';

export interface ElevationSample {
  /** Distance from the start, metres. */
  distanceM: number;
  /** Smoothed altitude, metres above sea level. */
  altM: number;
}

export interface ElevationStats {
  ascentM: number;
  descentM: number;
  minM: number;
  maxM: number;
}

/** Each altitude is averaged with its neighbours within this distance either side. */
const SMOOTH_WINDOW_M = 30;
/** A rise or fall only counts once it reaches this much from the last counted level. */
const MIN_CHANGE_M = 3;

/** Distance along the route and smoothed altitude, for the points that have an altitude. */
function series(points: RunPoint[]): ElevationSample[] {
  const raw: ElevationSample[] = [];
  let distance = 0;
  let prev: RunPoint | null = null;
  for (const p of points) {
    if (prev) distance += haversineM(prev, p);
    prev = p;
    if (typeof p.alt === 'number' && Number.isFinite(p.alt)) raw.push({ distanceM: distance, altM: p.alt });
  }
  if (raw.length < 2) return [];

  // Moving average over a window of route, walked with two pointers.
  const out: ElevationSample[] = [];
  let lo = 0;
  let hi = 0;
  let sum = 0;
  for (let i = 0; i < raw.length; i++) {
    const d = raw[i].distanceM;
    while (hi < raw.length && raw[hi].distanceM <= d + SMOOTH_WINDOW_M) sum += raw[hi++].altM;
    while (raw[lo].distanceM < d - SMOOTH_WINDOW_M) sum -= raw[lo++].altM;
    out.push({ distanceM: d, altM: sum / (hi - lo) });
  }
  return out;
}

/** Metres climbed and descended, and the lowest and highest points. Null when altitude was not recorded. */
export function elevationStats(points: RunPoint[]): ElevationStats | null {
  const s = series(points);
  if (s.length < 2) return null;
  let ascent = 0;
  let descent = 0;
  let level = s[0].altM;
  let min = level;
  let max = level;
  for (const { altM } of s) {
    min = Math.min(min, altM);
    max = Math.max(max, altM);
    const change = altM - level;
    if (change >= MIN_CHANGE_M) {
      ascent += change;
      level = altM;
    } else if (-change >= MIN_CHANGE_M) {
      descent -= change;
      level = altM;
    }
  }
  return { ascentM: Math.round(ascent), descentM: Math.round(descent), minM: Math.round(min), maxM: Math.round(max) };
}

/**
 * Climb and descent for each kilometre of the run (index 0 is the first km).
 * Each counted rise or fall goes to the kilometre in which it was reached, so
 * the kilometres add up to the run's totals. Empty when altitude was not recorded.
 */
export function elevationByKm(points: RunPoint[]): { ascentM: number; descentM: number }[] {
  const s = series(points);
  if (s.length < 2) return [];
  const count = Math.max(1, Math.ceil((s[s.length - 1].distanceM - 0.5) / 1000));
  const up = new Array<number>(count).fill(0);
  const down = new Array<number>(count).fill(0);
  let level = s[0].altM;
  for (const { distanceM, altM } of s) {
    const k = Math.min(count - 1, Math.floor(distanceM / 1000));
    const change = altM - level;
    if (change >= MIN_CHANGE_M) {
      up[k] += change;
      level = altM;
    } else if (-change >= MIN_CHANGE_M) {
      down[k] -= change;
      level = altM;
    }
  }
  return up.map((ascent, i) => ({ ascentM: Math.round(ascent), descentM: Math.round(down[i]) }));
}

/** The height profile of a run as evenly spaced samples along its distance, for drawing. */
export function elevationProfile(points: RunPoint[], samples = 60): ElevationSample[] {
  const s = series(points);
  const total = s.length > 0 ? s[s.length - 1].distanceM - s[0].distanceM : 0;
  if (s.length < 2 || total < 1 || samples < 2) return [];
  const out: ElevationSample[] = [];
  let j = 0;
  for (let i = 0; i < samples; i++) {
    const d = s[0].distanceM + (total * i) / (samples - 1);
    while (j < s.length - 2 && s[j + 1].distanceM < d) j++;
    const a = s[j];
    const b = s[j + 1];
    const span = b.distanceM - a.distanceM;
    const k = span > 0 ? Math.max(0, Math.min(1, (d - a.distanceM) / span)) : 0;
    out.push({ distanceM: d - s[0].distanceM, altM: a.altM + (b.altM - a.altM) * k });
  }
  return out;
}
