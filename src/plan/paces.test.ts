/// <reference types="jest" />
import type { Feel } from '@/domain/types';
import { predict10k, startingPrediction, zonesFromPrediction, currentZones } from './paces';
import { mkPlan } from './testkit';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const range = (r: { fast: number; slow: number }) => `${mmss(r.fast)}-${mmss(r.slow)}`;

test('Riegel with exponent 1.06', () => {
  expect(predict10k(10, 3600)).toBeCloseTo(3600, 6);
  expect(predict10k(5, 1725)).toBeCloseTo(1725 * 2 ** 1.06, 6);
});

test('starting predictions match the spec table', () => {
  expect(mmss(startingPrediction('hard'))).toBe('66:05');
  expect(mmss(startingPrediction('moderate'))).toBe('61:57');
  expect(mmss(startingPrediction('comfortable'))).toBe('57:49');
});

const table: [Feel, string, string, string][] = [
  ['hard', '7:36-8:16', '6:56-7:16', '6:29-6:44'],
  ['moderate', '7:07-7:45', '6:30-6:49', '6:04-6:19'],
  ['comfortable', '6:39-7:14', '6:04-6:22', '5:40-5:54'],
];
test.each(table)("starting paces for %s match the spec to the second", (feel: Feel, easy: string, steady: string, tempo: string) => {
  const z = zonesFromPrediction(startingPrediction(feel), { distanceKm: 10, targetSeconds: 3600 });
  expect(range(z.easy)).toBe(easy);
  expect(range(z.steady)).toBe(steady);
  expect(range(z.tempo)).toBe(tempo);
});

test('goal pace is fixed by the goal, 5K pace is 95-97%', () => {
  const z = zonesFromPrediction(3717, { distanceKm: 10, targetSeconds: 3600 });
  expect(range(z.goal)).toBe('5:55-6:00');
  expect(z.fiveK.fast).toBe(Math.round(371.7 * 0.95));
  expect(z.fiveK.slow).toBe(Math.round(371.7 * 0.97));
  expect(z.predicted10kSeconds).toBe(3717);
});

test('currentZones uses the latest benchmark and the pace multiplier', () => {
  const s = mkPlan('moderate');
  expect(currentZones(s).predicted10kSeconds).toBe(3717);
  const withBench = {
    ...s,
    benchmarks: [
      { date: '2026-12-01', distanceKm: 3, seconds: 1000, predicted10kSeconds: 3600 },
      { date: '2026-12-20', distanceKm: 3, seconds: 900, predicted10kSeconds: 3300 },
    ],
  };
  expect(currentZones(withBench).predicted10kSeconds).toBe(3300);
  const slowed = currentZones({ ...withBench, paceMultiplier: 1.05 });
  expect(slowed.easy.fast).toBe(Math.round(Math.round(330 * 1.15) * 1.05));
});
