/// <reference types="jest" />
import { PLAN_TEMPLATE, BLOCK_B, MAINTENANCE, STRENGTH } from './template';
import { isQualitySession } from './sessions';
import type { SessionTemplate } from '@/domain/types';

const totals = [
  4.5, 5.5, 6, 5, 7, 7.5, 8, 6.5, 9, 10, 11, 8, 11.5, 13, 13, 11, 13.5, 15, 16, 11, 14, 12, 15, 16.5, 16,
  12, 18.5, 17, 19.5, 14, 20.5, 16, 11.5, 13,
];
const longs = [
  2.5, 3, 3.5, 3, 4, 4.5, 5, 2.5, 5.5, 6, 6.5, 5, 7, 7.5, 8, 5, 8.5, 9, 9.5, 7, 10, 6, 9, 10, 10, 7, 11, 10, 11,
  8, 12, 10, 7, 10,
];

const all = (): SessionTemplate[] =>
  [...PLAN_TEMPLATE, ...BLOCK_B, ...MAINTENANCE].flatMap((w) => [w.long, w.short]);

test('34 authored weeks, numbered 1..34, with every weekly total from the spec', () => {
  expect(PLAN_TEMPLATE).toHaveLength(34);
  PLAN_TEMPLATE.forEach((w, i) => {
    expect(w.planWeek).toBe(i + 1);
    expect(w.long.totalKm + w.short.totalKm).toBeCloseTo(totals[i], 9);
    expect(w.long.totalKm).toBe(longs[i]);
  });
});

test('every session segments sum to its total', () => {
  for (const s of [...all(), STRENGTH]) {
    const sum = s.segments.reduce((a, g) => a + g.distanceM, 0);
    expect(sum).toBe(Math.round(s.totalKm * 1000));
  }
  expect(STRENGTH.kind).toBe('strength');
  expect(STRENGTH.segments).toEqual([]);
});

test('phases, blocks, lighter weeks, taper, milestones', () => {
  const phase = (n: number) => PLAN_TEMPLATE[n - 1].phase;
  expect([phase(1), phase(8), phase(9), phase(16), phase(17), phase(22), phase(23), phase(34)]).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  const lighter = PLAN_TEMPLATE.filter((w) => w.lighter).map((w) => w.planWeek);
  expect(lighter).toEqual([4, 8, 12, 16, 20, 22, 26, 30]);
  expect(PLAN_TEMPLATE.filter((w) => w.taper).map((w) => w.planWeek)).toEqual([33]);
  expect(PLAN_TEMPLATE.find((w) => w.planWeek === 24)!.block).toBe('A');
  expect(PLAN_TEMPLATE.find((w) => w.planWeek === 29)!.block).toBe('B');
  expect(PLAN_TEMPLATE.find((w) => w.planWeek === 32)!.block).toBe('final');
  expect(PLAN_TEMPLATE.filter((w) => w.milestone).map((w) => [w.planWeek, w.milestone])).toEqual([
    [7, 'first5k'],
    [21, 'first10k'],
    [34, 'goal'],
  ]);
});

test('quality sessions: 1 km warm-up, jogs only between reps, cooldown of at least 300 m', () => {
  const w10 = PLAN_TEMPLATE[9].short;
  expect(w10.kind).toBe('quality');
  expect(w10.segments.map((s) => [s.kind, s.zone, s.distanceM])).toEqual([
    ['warmup', 'easy', 1000],
    ['rep', 'steady', 1000],
    ['jog', 'easy', 400],
    ['rep', 'steady', 1000],
    ['cooldown', 'easy', 600],
  ]);
  expect(w10.reps).toEqual({ count: 2, distanceM: 1000, jogM: 400, zone: 'steady' });
  for (const s of all().filter((x) => x.kind === 'quality')) {
    expect(s.segments[0]).toEqual({ kind: 'warmup', zone: 'easy', distanceM: 1000 });
    const last = s.segments[s.segments.length - 1];
    expect(last.kind).toBe('cooldown');
    expect(last.distanceM).toBeGreaterThanOrEqual(300);
  }
  expect(PLAN_TEMPLATE[26].short.segments.at(-1)!.distanceM).toBe(300); // week 27
});

test('quality zones by week', () => {
  const z = (n: number) => PLAN_TEMPLATE[n - 1].short.reps?.zone;
  expect([z(10), z(11), z(13), z(19), z(23), z(25), z(28), z(29), z(32), z(33)]).toEqual([
    'steady', 'steady', 'tempo', 'tempo', 'goal', 'fiveK', 'fiveK', 'goal', 'fiveK', 'goal',
  ]);
});

test('benchmarks and the time trial', () => {
  for (const n of [8, 16, 22, 30]) {
    const b = PLAN_TEMPLATE[n - 1].short;
    expect(b.kind).toBe('benchmark');
    expect(b.segments[0]).toEqual({ kind: 'warmup', zone: 'easy', distanceM: 1000 });
    expect(b.segments[1]).toEqual({ kind: 'timed', zone: 'timed', distanceM: b.timedKm! * 1000 });
  }
  expect(PLAN_TEMPLATE[7].short.timedKm).toBe(3);
  expect(PLAN_TEMPLATE[15].short.timedKm).toBe(5);
  const w34 = PLAN_TEMPLATE[33];
  expect(w34.long.kind).toBe('timeTrial');
  expect(w34.long.totalKm).toBe(10);
  expect(w34.long.timedKm).toBe(10);
  expect(w34.long.segments).toEqual([{ kind: 'timed', zone: 'timed', distanceM: 10000 }]);
  expect(w34.short.kind).toBe('easy');
  expect(w34.short.segments[0].zone).toBe('veryEasy');
});

test('long runs with a faster finish', () => {
  const f = (n: number) => PLAN_TEMPLATE[n - 1].long;
  expect(f(25).fastFinish).toEqual({ distanceM: 2000, zone: 'steady' });
  expect(f(28).fastFinish).toEqual({ distanceM: 3000, zone: 'steady' });
  expect(f(32).fastFinish).toEqual({ distanceM: 3000, zone: 'goal' });
  expect(f(32).segments.map((s) => [s.kind, s.zone, s.distanceM])).toEqual([
    ['easy', 'easy', 7000],
    ['finish', 'goal', 3000],
  ]);
  expect(PLAN_TEMPLATE.filter((w) => w.long.fastFinish).map((w) => w.planWeek)).toEqual([25, 28, 32]);
});

test('strides flags', () => {
  // Strides start in week 3 and follow most easy Thursdays; the taper long run carries them too.
  expect(PLAN_TEMPLATE.filter((w) => w.short.strides).map((w) => w.planWeek)).toEqual([3, 5, 6, 7, 9, 12, 20, 26]);
  expect(PLAN_TEMPLATE.filter((w) => w.long.strides).map((w) => w.planWeek)).toEqual([33]);
  expect(isQualitySession(PLAN_TEMPLATE[6].short)).toBe(false);
});

test('BLOCK_B is weeks 27-30 and MAINTENANCE is the four-week cycle', () => {
  expect(BLOCK_B.map((w) => w.planWeek)).toEqual([27, 28, 29, 30]);
  expect(BLOCK_B.every((w) => w.block === 'B')).toBe(true);
  expect(MAINTENANCE.map((w) => w.long.totalKm)).toEqual([8, 9, 10, 7]);
  expect(MAINTENANCE.map((w) => w.short.reps?.zone ?? w.short.kind)).toEqual(['tempo', 'goal', 'fiveK', 'easy']);
  expect(MAINTENANCE.every((w) => w.phase === 5 && w.block === 'maintenance')).toBe(true);
  expect(MAINTENANCE[3].lighter).toBe(true);
});

// ───────── The coaching rules of the second revision ─────────

const week = (n: number) => PLAN_TEMPLATE[n - 1];
const hardKm = (s: SessionTemplate) =>
  s.segments.filter((g) => g.kind === 'rep' || g.kind === 'finish' || g.kind === 'timed').reduce((a, g) => a + g.distanceM, 0) / 1000;

test('tempo recoveries never lengthen from one tempo session to the next of the same repeat length', () => {
  const tempo = PLAN_TEMPLATE.map((w) => w.short.reps).filter((r) => r?.zone === 'tempo');
  const oneKm = tempo.filter((r) => r!.distanceM === 1000).map((r) => r!.jogM);
  expect(oneKm).toEqual([400, 300, 200, 200]);
});

test('each Phase 4 block has two goal-pace sessions and one 5K-pace session', () => {
  const zones = (from: number, to: number) => PLAN_TEMPLATE.slice(from - 1, to).map((w) => w.short.reps?.zone).filter(Boolean);
  expect(zones(23, 26).sort()).toEqual(['fiveK', 'goal', 'goal']);
  expect(zones(27, 30).sort()).toEqual(['fiveK', 'goal', 'goal']);
});

test('a faster-finish long run is never paired with the biggest goal-pace session of its block', () => {
  for (const [from, to] of [[23, 26], [27, 30], [31, 33]]) {
    const block = PLAN_TEMPLATE.slice(from - 1, to);
    const biggest = Math.max(...block.map((w) => (w.short.reps?.zone === 'goal' ? hardKm(w.short) : 0)));
    for (const w of block) {
      if (w.long.fastFinish) expect(w.short.reps?.zone === 'goal' && hardKm(w.short) === biggest).toBe(false);
    }
  }
});

test('no week has more than 40% of its distance at steady effort or harder', () => {
  for (const w of PLAN_TEMPLATE.slice(0, 33)) {
    if (w.short.kind === 'benchmark') continue;
    const share = (hardKm(w.long) + hardKm(w.short)) / (w.long.totalKm + w.short.totalKm);
    expect(share).toBeLessThanOrEqual(0.4);
  }
});

test('the taper week is 40 to 60% below the peak week and keeps goal-pace running', () => {
  const peak = Math.max(...PLAN_TEMPLATE.map((w) => w.long.totalKm + w.short.totalKm));
  const taper = week(33).long.totalKm + week(33).short.totalKm;
  expect(1 - taper / peak).toBeGreaterThanOrEqual(0.4);
  expect(1 - taper / peak).toBeLessThanOrEqual(0.6);
  expect(week(33).short.reps?.zone).toBe('goal');
});
