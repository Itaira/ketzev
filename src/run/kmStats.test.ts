import { describe, expect, it } from '@jest/globals';

import type { RunPoint, Split } from '@/domain/types';

import { elevationByKm, elevationStats } from './elevation';
import { kmStats } from './kmStats';

function route(totalM: number, alt: (d: number) => number | undefined, stepM = 10): RunPoint[] {
  const pts: RunPoint[] = [];
  for (let d = 0, i = 0; d <= totalM; d += stepM, i++) {
    pts.push({ t: 1_700_000_000_000 + i * 4000, lat: 32 + d / 111_320, lon: 34.77, acc: 5, alt: alt(d) });
  }
  return pts;
}

const splits: Split[] = [
  { km: 1, seconds: 420 },
  { km: 2, seconds: 400 },
  { km: 3, seconds: 440 },
  { km: 4, seconds: 210, partialM: 500 },
];
const run = { splits, avgPaceSecPerKm: 420 };

describe('kmStats', () => {
  it('is empty for a run with no splits', () => {
    expect(kmStats({ splits: [], avgPaceSecPerKm: 0 }, [])).toEqual([]);
  });

  it('gives pace, running total and the gap to the average for every kilometre', () => {
    const s = kmStats(run, []);
    expect(s.map((x) => x.paceSecPerKm)).toEqual([420, 400, 440, 420]);
    expect(s.map((x) => x.cumulativeSeconds)).toEqual([420, 820, 1260, 1470]);
    expect(s.map((x) => x.deltaVsAvgSec)).toEqual([0, -20, 20, 0]);
    expect(s[3].partialM).toBe(500);
    expect(s.every((x) => x.ascentM === null && x.descentM === null)).toBe(true);
  });

  it('marks the fastest and slowest full kilometres, and never a partial one', () => {
    const s = kmStats(run, []);
    expect(s.map((x) => x.fastest)).toEqual([false, true, false, false]);
    expect(s.map((x) => x.slowest)).toEqual([false, false, true, false]);
    // One full kilometre is neither fastest nor slowest: there is nothing to compare it with.
    const one = kmStats({ splits: [{ km: 1, seconds: 400 }], avgPaceSecPerKm: 400 }, []);
    expect(one[0].fastest || one[0].slowest).toBe(false);
  });

  it('adds climb and descent per kilometre when altitude was recorded', () => {
    // Up 40 m over the first km, flat for the second, down 20 m over the third, flat after.
    const alt = (d: number) => (d <= 1000 ? d * 0.04 : d <= 2000 ? 40 : d <= 3000 ? 40 - (d - 2000) * 0.02 : 20);
    const pts = route(3500, alt);
    const s = kmStats(run, pts);
    expect(s[0].ascentM).toBeGreaterThanOrEqual(33);
    expect(s[0].descentM).toBe(0);
    expect(s[1].ascentM).toBeLessThanOrEqual(5);
    expect(s[2].descentM).toBeGreaterThanOrEqual(14);
    expect(s[3].ascentM).toBe(0);
  });

  it('never returns NaN for a zero-length partial split', () => {
    const s = kmStats({ splits: [{ km: 1, seconds: 30, partialM: 0 }], avgPaceSecPerKm: 0 }, []);
    expect(Number.isFinite(s[0].paceSecPerKm)).toBe(true);
  });
});

describe('elevationByKm', () => {
  it('adds up to the totals for the whole run', () => {
    const pts = route(3500, (d) => 20 + 15 * Math.sin(d / 400));
    const byKm = elevationByKm(pts);
    const total = elevationStats(pts)!;
    const up = byKm.reduce((a, k) => a + k.ascentM, 0);
    const down = byKm.reduce((a, k) => a + k.descentM, 0);
    expect(Math.abs(up - total.ascentM)).toBeLessThanOrEqual(byKm.length);
    expect(Math.abs(down - total.descentM)).toBeLessThanOrEqual(byKm.length);
    expect(byKm).toHaveLength(4);
  });

  it('is empty without altitude', () => {
    expect(elevationByKm(route(2000, () => undefined))).toEqual([]);
  });
});
