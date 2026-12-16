import { describe, expect, it } from '@jest/globals';

import type { RunPoint } from '@/domain/types';

import { elevationProfile, elevationStats } from './elevation';
import { initialRecorder, reduceRecorder, toRunRecord } from './index';

/** A straight run north: one point every `stepM` metres, with the altitude given by `alt(distance)`. */
function route(totalM: number, alt: (d: number) => number | undefined, stepM = 10): RunPoint[] {
  const pts: RunPoint[] = [];
  for (let d = 0, i = 0; d <= totalM; d += stepM, i++) {
    pts.push({ t: 1_700_000_000_000 + i * 4000, lat: 32 + d / 111_320, lon: 34.77, acc: 5, alt: alt(d) });
  }
  return pts;
}
const noise = (d: number) => ((d / 10) % 2 === 0 ? 1.5 : -1.5);

describe('elevationStats', () => {
  it('is null without altitude, with one point, or with no points', () => {
    expect(elevationStats([])).toBeNull();
    expect(elevationStats(route(0, () => 20))).toBeNull();
    expect(elevationStats(route(500, () => undefined))).toBeNull();
  });

  it('counts no climb on a flat route with GPS jitter', () => {
    const s = elevationStats(route(1000, (d) => 20 + noise(d)))!;
    expect(s.ascentM).toBe(0);
    expect(s.descentM).toBe(0);
  });

  it('measures a steady 50 m climb, with or without jitter', () => {
    const clean = elevationStats(route(1000, (d) => 10 + d * 0.05))!;
    expect(clean.ascentM).toBeGreaterThanOrEqual(45);
    expect(clean.ascentM).toBeLessThanOrEqual(50);
    expect(clean.descentM).toBe(0);
    const noisy = elevationStats(route(1000, (d) => 10 + d * 0.05 + noise(d)))!;
    expect(noisy.ascentM).toBeGreaterThanOrEqual(44);
    expect(noisy.ascentM).toBeLessThanOrEqual(53);
    expect(noisy.minM).toBeGreaterThanOrEqual(9);
    expect(noisy.maxM).toBeLessThanOrEqual(61);
  });

  it('measures up and down separately', () => {
    const s = elevationStats(route(1200, (d) => (d <= 600 ? d * 0.05 : 30 - (d - 600) * 0.05)))!;
    expect(s.ascentM).toBeGreaterThanOrEqual(26);
    expect(s.ascentM).toBeLessThanOrEqual(30);
    expect(s.descentM).toBeGreaterThanOrEqual(26);
    expect(s.descentM).toBeLessThanOrEqual(30);
    expect(s.maxM).toBeGreaterThan(26);
  });

  it('ignores points that have no altitude', () => {
    const pts = route(1000, (d) => ((d / 10) % 3 === 0 ? undefined : 10 + d * 0.05));
    const s = elevationStats(pts)!;
    expect(s.ascentM).toBeGreaterThanOrEqual(44);
    expect(s.ascentM).toBeLessThanOrEqual(50);
  });

  it('never returns NaN for points in the same place', () => {
    const pts: RunPoint[] = [0, 1, 2, 3].map((i) => ({ t: i * 1000, lat: 32, lon: 34, acc: 5, alt: 10 + i }));
    const s = elevationStats(pts)!;
    expect(Number.isFinite(s.ascentM)).toBe(true);
    expect(Number.isFinite(s.minM)).toBe(true);
  });
});

describe('elevationProfile', () => {
  it('is empty without altitude', () => {
    expect(elevationProfile(route(500, () => undefined))).toEqual([]);
  });

  it('gives evenly spaced samples from the start to the full distance', () => {
    const p = elevationProfile(route(1000, (d) => 10 + d * 0.05), 50);
    expect(p).toHaveLength(50);
    expect(p[0].distanceM).toBe(0);
    expect(p[49].distanceM).toBeGreaterThan(990);
    expect(p[49].distanceM).toBeLessThan(1010);
    for (let i = 1; i < p.length; i++) expect(p[i].distanceM).toBeGreaterThan(p[i - 1].distanceM);
    expect(p[0].altM).toBeLessThan(p[49].altM);
    expect(p.every((x) => Number.isFinite(x.altM))).toBe(true);
  });
});

describe('the recorder keeps altitude and the run record carries the climb', () => {
  it('stores alt on accepted points and reports ascent', () => {
    let s = reduceRecorder(initialRecorder(), { type: 'start', t: 1_700_000_000_000, segments: [] });
    for (const point of route(1000, (d) => 10 + d * 0.05)) s = reduceRecorder(s, { type: 'point', point });
    s = reduceRecorder(s, { type: 'finish', t: 1_700_000_000_000 + 500_000 });
    expect(s.points[5].alt).toBeCloseTo(10 + 50 * 0.05, 6);
    const rec = toRunRecord(s, { id: 'r1', kind: 'free' });
    expect(rec.ascentM).toBeGreaterThanOrEqual(44);
    expect(rec.ascentM).toBeLessThanOrEqual(50);
    expect(rec.descentM).toBe(0);
  });

  it('leaves the climb out when there is no altitude', () => {
    let s = reduceRecorder(initialRecorder(), { type: 'start', t: 1_700_000_000_000, segments: [] });
    for (const point of route(300, () => undefined)) s = reduceRecorder(s, { type: 'point', point });
    const rec = toRunRecord(s, { id: 'r2', kind: 'free' });
    expect(rec.ascentM).toBeUndefined();
    expect(rec.descentM).toBeUndefined();
  });
});
