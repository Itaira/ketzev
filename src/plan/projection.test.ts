/// <reference types="jest" />
import { advance } from './adapt';
import { projection } from './projection';
import { mkPlan, mkRun, START, doSession } from './testkit';
import { addDays } from './dates';

test('empty state', () => {
  const p = projection(mkPlan(), []);
  expect(p).toEqual({ first10kDate: addDays(START, 7 * 20), goalDate: addDays(START, 7 * 33), totalWeeks: 34, track: null, longestKm: 2 });
});

test('first 10 km date is null once reached, goal date null once the goal is reached', () => {
  const s = mkPlan();
  s.weeks[20].sessions[0].status = 'done';
  expect(projection(s, []).first10kDate).toBeNull();
  s.goalReached = true;
  expect(projection(s, []).goalDate).toBeNull();
});

test('dates move when weeks are inserted', () => {
  const s = mkPlan();
  const t = advance(s, addDays(START, 1), []);
  expect(projection(t, []).first10kDate).toBe(addDays(START, 7 * 21));
  expect(projection(t, []).totalWeeks).toBe(35);
});

test('longest run completed so far', () => {
  const r = mkRun({ id: 'x', date: START, distanceM: 5200 });
  expect(projection(mkPlan(), [r]).longestKm).toBeCloseTo(5.2, 9);
  const { state, runs } = doSession(mkPlan(), [], 'w01-long');
  expect(projection(state, runs).longestKm).toBe(2.5);
});

test('track compares the latest benchmark prediction with the on-track line, 2% either way', () => {
  // line at plan week 8 for a moderate start: 3717 + (3600 - 3717) * 8 / 34 = 3689.5
  const at = (pred: number) => {
    const s = mkPlan('moderate');
    s.benchmarks = [{ date: addDays(START, 7 * 7 + 4), distanceKm: 3, seconds: 900, predicted10kSeconds: pred }];
    return projection(s, []).track;
  };
  expect(at(3500)).toBe('ahead');
  expect(at(3690)).toBe('onTrack');
  expect(at(3900)).toBe('behind');
  expect(at(Math.round(3689.5 * 0.98) - 1)).toBe('ahead');
  expect(at(Math.round(3689.5 * 1.02) + 1)).toBe('behind');
});
