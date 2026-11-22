/// <reference types="jest" />
import { validate } from './validate';
import { mkPlan, mkRun, START } from './testkit';
import { addDays } from './dates';
import { PLAN_TEMPLATE } from './template';

test('the authored plan passes all five limits', () => {
  expect(validate(mkPlan(), [])).toEqual([]);
  for (const feel of ['hard', 'comfortable'] as const) expect(validate(mkPlan(feel), [])).toEqual([]);
});

test('long run step: more than 1 km over the last four weeks, or over 12 km', () => {
  const s = mkPlan();
  s.weeks[4].sessions[0].template = { ...s.weeks[4].sessions[0].template, totalKm: 6 };
  expect(validate(s, []).map((v) => [v.limit, v.weekIndex])).toEqual([['longRunStep', 4]]);
  const t = mkPlan();
  t.weeks[30].sessions[0].template = { ...t.weeks[30].sessions[0].template, totalKm: 13 };
  expect(validate(t, []).some((v) => v.limit === 'longRunStep' && v.weekIndex === 30)).toBe(true);
});

test('long run step is measured against completed runs where they exist', () => {
  const s = mkPlan();
  // Week 2 long done at only 2 km; week 3 planned 3.5 is more than 1 km over what was run (max 2 + 1).
  s.weeks[0].sessions[0].status = 'done';
  s.weeks[0].sessions[0].runId = 'a';
  s.weeks[1].sessions[0].status = 'done';
  s.weeks[1].sessions[0].runId = 'b';
  s.weeks[0].sessions[1].status = 'missed';
  s.weeks[1].sessions[1].status = 'missed';
  const runs = [mkRun({ id: 'a', date: START, distanceM: 2000, sessionId: 'w01-long' }), mkRun({ id: 'b', date: addDays(START, 7), distanceM: 2000, sessionId: 'w02-long' })];
  expect(validate(s, runs).some((v) => v.limit === 'longRunStep' && v.weekIndex === 2)).toBe(true);
});

test('consecutive days, including across the week boundary', () => {
  const s = mkPlan();
  s.weeks[0].sessions[1].date = addDays(START, 6); // Saturday, next Sunday is a long run
  expect(validate(s, []).map((v) => [v.limit, v.weekIndex])).toEqual([['consecutiveDays', 1]]);
});

test('one quality session per week; faster finish only in Phase 4 and at most twice in four weeks', () => {
  const s = mkPlan();
  s.weeks[9].sessions[0].template = { ...PLAN_TEMPLATE[13].short }; // quality long on a quality week
  expect(validate(s, []).some((v) => v.limit === 'oneQualityPerWeek' && v.weekIndex === 9)).toBe(true);
  const f = mkPlan();
  f.weeks[26].sessions[0].template = { ...PLAN_TEMPLATE[24].long }; // finish in 25 and 27 and 28 -> three in a window
  expect(validate(f, []).some((v) => v.limit === 'oneQualityPerWeek')).toBe(true);
  const early = mkPlan();
  early.weeks[10].sessions[0].template = { ...PLAN_TEMPLATE[24].long, totalKm: 6.5, segments: PLAN_TEMPLATE[24].long.segments };
  expect(validate(early, []).some((v) => v.limit === 'oneQualityPerWeek' && v.weekIndex === 10)).toBe(true);
});

test('four building weeks in a row', () => {
  const s = mkPlan();
  s.weeks[3].template = { ...s.weeks[3].template, lighter: false };
  expect(validate(s, []).map((v) => [v.limit, v.weekIndex])).toEqual([['fourBuildingWeeks', 4]]);
});

test('bonus run size: half the long run, 4 km max, from plan week 5', () => {
  const s = mkPlan();
  const big = mkRun({ id: 'b1', kind: 'bonus', date: addDays(START, 7 * 8 + 2), distanceM: 4500 }); // week 9, long 5.5
  expect(validate(s, [big]).map((v) => v.limit)).toContain('bonusRunSize');
  const ok = mkRun({ id: 'b2', kind: 'bonus', date: addDays(START, 7 * 8 + 2), distanceM: 2700 });
  expect(validate(s, [ok]).map((v) => v.limit)).not.toContain('bonusRunSize');
  const early = mkRun({ id: 'b3', kind: 'bonus', date: addDays(START, 2), distanceM: 1000 });
  expect(validate(s, [early]).map((v) => v.limit)).toContain('bonusRunSize');
});
