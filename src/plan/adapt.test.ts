/// <reference types="jest" />
import { advance } from './adapt';
import { mkPlan, mkRun, START, completeWeeks, monday, session, doSession } from './testkit';
import { addDays } from './dates';
import { PLAN_TEMPLATE } from './template';
import { validate } from './validate';
import type { PlanState } from '@/domain/types';

const reasons = (s: PlanState) => s.history.map((h) => (h.action.type === 'engine' ? h.action.reason : h.action.type));

test('advance on an untouched authored plan changes nothing', () => {
  const s = mkPlan();
  expect(advance(s, START, [])).toEqual(s);
  expect(advance(s, addDays(START, -10), [])).toEqual(s);
});

test('past planned sessions become missed; the optional session is never missed', () => {
  const s = advance(mkPlan(), addDays(START, 40), []);
  expect(session(s, 'w01-short').status).toBe('missed');
  expect(session(s, 'w01-opt').status).toBe('planned');
});

test('long run missed: the plan week repeats, whether or not Thursday was done; later weeks shift', () => {
  const p = mkPlan();
  const s = advance(p, monday(p, 0), []);
  expect(session(s, 'w01-long').status).toBe('missed');
  expect(s.weeks).toHaveLength(35);
  expect(s.weeks[1].origin).toBe('repeat');
  expect(s.weeks[1].template.planWeek).toBe(1);
  expect(s.weeks[1].sessions.map((x) => x.id)).toEqual(['w02-long', 'w02-short', 'w02-opt']);
  expect(s.weeks[2].template.planWeek).toBe(2);
  expect(s.weeks[2].startDate).toBe(addDays(START, 14));
  expect(s.weeks[2].sessions[0].id).toBe('w03-long');
  expect(reasons(s)).toEqual(['longRunMissed']);
  expect(s.history[0].before).toHaveLength(34);
  // idempotent
  expect(advance(s, monday(p, 0), [])).toEqual(s);
  expect(advance(s, addDays(monday(p, 0), 2), [])).toEqual({ ...s, weeks: expect.any(Array) });
  expect(advance(s, addDays(monday(p, 0), 2), []).weeks).toHaveLength(35);
});

test('a missed Thursday alone changes nothing else: never made up', () => {
  const { state, runs } = completeWeeks(mkPlan(), 0);
  const p = mkPlan();
  const done = doSession(p, runs, 'w01-long');
  const s = advance(done.state, addDays(START, 5), done.runs);
  expect(session(s, 'w01-short').status).toBe('missed');
  expect(s.weeks).toHaveLength(34);
  expect(state).toBeDefined();
});

test('two missed long runs in a row step back two plan weeks', () => {
  const { state, runs } = completeWeeks(mkPlan(), 4);
  let s = advance(state, monday(state, 4), runs); // week 5 long missed -> repeat
  expect(s.weeks[5].origin).toBe('repeat');
  s = advance(s, monday(s, 5), runs); // the repeat missed too
  expect(reasons(s)).toEqual(['longRunMissed', 'stepBackTwo']);
  expect(s.weeks.slice(6, 9).map((w) => [w.origin, w.template.planWeek])).toEqual([
    ['stepBack', 3],
    ['stepBack', 4],
    ['stepBack', 5],
  ]);
  expect(s.weeks[9].template.planWeek).toBe(6);
  expect(s.weeks).toHaveLength(34 + 4);
  expect(s.paceMultiplier).toBe(1);
  expect(advance(s, monday(s, 5), runs)).toEqual(s);
});

test('three missed long runs restart the same two-week step back, not a bigger one', () => {
  const { state, runs } = completeWeeks(mkPlan(), 4);
  let s = advance(state, monday(state, 4), runs);
  s = advance(s, monday(s, 5), runs);
  s = advance(s, monday(s, 6), runs);
  expect(s.weeks.slice(7, 10).map((w) => w.template.planWeek)).toEqual([3, 4, 5]);
  expect(s.weeks[10].template.planWeek).toBe(6);
  expect(s.weeks).toHaveLength(34 + 5);
});

test('four or more missed weeks step back toward 60% of the last long run and slow paces by 5%', () => {
  const { state, runs } = completeWeeks(mkPlan(), 6); // last completed long: 4.5 km, plan week 6
  let s = state;
  for (let i = 6; i < 10; i++) s = advance(s, monday(s, i), runs);
  expect(s.paceMultiplier).toBe(1.05);
  expect(reasons(s)).toEqual(['longRunMissed', 'stepBackTwo', 'forcedLighter', 'stepBackTwo', 'stepBackLong']);
  // 60% of 4.5 = 2.7: closest long run is 2.5 (week 1, lowest week wins the tie).
  expect(s.weeks[10].origin).toBe('stepBack');
  expect(s.weeks[10].template.planWeek).toBe(1);
  expect(s.weeks[10].template.long.totalKm).toBe(2.5);
  expect(s.weeks[16].template.planWeek).toBe(7);
  expect(s.weeks[17].template.planWeek).toBe(8);
  expect(advance(s, monday(s, 9), runs)).toEqual(s);
});

test('a missed benchmark replaces the Thursday session of the following week', () => {
  const { state, runs } = completeWeeks(mkPlan(), 7);
  const bench = doSession(state, runs, 'w08-long');
  const s = advance(bench.state, addDays(state.weeks[7].startDate, 5), bench.runs);
  expect(session(s, 'w08-short').status).toBe('missed');
  expect(s.weeks).toHaveLength(34);
  const next = s.weeks[8].sessions.find((x) => x.slot === 'short')!;
  expect(next.template.kind).toBe('benchmark');
  expect(next.template.timedKm).toBe(3);
  expect(reasons(s)).toEqual(['benchmarkMoved']);
  expect(advance(s, addDays(state.weeks[7].startDate, 5), bench.runs)).toEqual(s);
});

test('a long run cut short caps the next long run by the 1 km rule, measured from what was run', () => {
  const p = mkPlan();
  let st = p;
  let runs = [] as ReturnType<typeof mkRun>[];
  ({ state: st, runs } = doSession(st, runs, 'w01-long', {}, 2));
  ({ state: st, runs } = doSession(st, runs, 'w02-long', {}, 2));
  st = advance(st, st.weeks[2].startDate, runs);
  expect(session(st, 'w03-long').template.totalKm).toBe(3); // planned 3.5, ref 2 km + 1
  const t = session(st, 'w03-long').template;
  expect(t.segments.reduce((a, g) => a + g.distanceM, 0)).toBe(3000);
  expect(validate(st, runs).filter((v) => v.limit === 'longRunStep')).toEqual([]);
  expect(advance(st, st.weeks[2].startDate, runs)).toEqual(st);
});

test('four building weeks in a row make the next week lighter: both sessions cut 25%, no quality', () => {
  const p = mkPlan();
  p.weeks[11].template = { ...p.weeks[11].template, lighter: false };
  const s = advance(p, START, []);
  const w = s.weeks[12];
  expect(w.template.lighter).toBe(true);
  expect(w.template.long.totalKm).toBeCloseTo(5.2, 9);
  expect(w.template.short.kind).toBe('easy');
  expect(w.sessions[1].template.totalKm).toBeCloseTo(3.3, 9);
  expect(w.sessions[1].template.segments.every((g) => g.zone === 'easy')).toBe(true);
  expect(reasons(s)).toEqual(['forcedLighter']);
  expect(validate(s, []).filter((v) => v.limit === 'fourBuildingWeeks')).toEqual([]);
  expect(advance(s, START, [])).toEqual(s);
});

test('maintenance cycles keep being appended after the goal', () => {
  const p = mkPlan();
  p.goalReached = true;
  p.weeks.forEach((w) => w.sessions.forEach((x) => (x.status = 'done')));
  const far = addDays(START, 7 * 34);
  const s = advance(p, far, []);
  expect(s.weeks.length).toBeGreaterThanOrEqual(38);
  expect(s.weeks[34].origin).toBe('maintenance');
  expect(s.weeks[34].template.long.totalKm).toBe(8);
  expect(advance(s, far, [])).toEqual(s);
  expect(PLAN_TEMPLATE).toHaveLength(34);
});
