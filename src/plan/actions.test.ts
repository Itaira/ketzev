/// <reference types="jest" />
import { advance } from './adapt';
import { applyAction, undo, moveOptions, dropForNoRoom } from './actions';
import { validate } from './validate';
import { mkPlan, mkRun, START, session } from './testkit';
import { addDays } from './dates';
import type { PlanAction, PlanState } from '@/domain/types';

const run = (s: PlanState, a: PlanAction, today = START, runs: ReturnType<typeof mkRun>[] = []) => applyAction(s, a, today, runs);
const ok = (r: ReturnType<typeof run>) => {
  if (!r.ok) throw new Error(r.limit + ': ' + r.reason);
  return r;
};

describe('moveSession', () => {
  test('a free day inside the week works and records the change', () => {
    const p = mkPlan();
    const r = ok(run(p, { type: 'moveSession', sessionId: 'w01-short', toDate: addDays(START, 5) }));
    const s = session(r.next, 'w01-short');
    expect(s.date).toBe(addDays(START, 5));
    expect(s.movedFrom).toBe(addDays(START, 4));
    expect(r.summary).toMatch(/Fri 27 Nov/);
    expect(r.next.history).toHaveLength(1);
    expect(r.next.history[0].before).toHaveLength(34);
    expect(p.history).toHaveLength(0); // input untouched
  });

  test('Saturday clashes with next Sunday long run (week boundary)', () => {
    const r = run(mkPlan(), { type: 'moveSession', sessionId: 'w01-short', toDate: addDays(START, 6) });
    expect(r).toMatchObject({ ok: false, limit: 'consecutiveDays' });
    if (!r.ok) expect(r.reason).toMatch(/consecutive|day/i);
  });

  test('a day that already has a run is refused, planned or done', () => {
    // Planned: the short run cannot land on the long run's own day.
    expect(run(mkPlan(), { type: 'moveSession', sessionId: 'w01-short', toDate: START })).toMatchObject({ ok: false, limit: 'consecutiveDays' });
    // Done: the same holds once the long run has been recorded.
    const p = mkPlan();
    session(p, 'w01-long').status = 'done';
    expect(run(p, { type: 'moveSession', sessionId: 'w01-short', toDate: START })).toMatchObject({ ok: false, limit: 'consecutiveDays' });
    expect(moveOptions(p, 'w01-short', START, [])).not.toContain(START);
  });

  test('the day after the long run clashes', () => {
    expect(run(mkPlan(), { type: 'moveSession', sessionId: 'w01-short', toDate: addDays(START, 1) })).toMatchObject({ ok: false, limit: 'consecutiveDays' });
  });

  test('past dates, other weeks and unknown sessions are invalid targets', () => {
    const p = mkPlan();
    expect(run(p, { type: 'moveSession', sessionId: 'w01-short', toDate: addDays(START, 1) }, addDays(START, 3))).toMatchObject({ ok: false, limit: 'invalidTarget' });
    expect(run(p, { type: 'moveSession', sessionId: 'w01-short', toDate: addDays(START, 9) })).toMatchObject({ ok: false, limit: 'invalidTarget' });
    expect(run(p, { type: 'moveSession', sessionId: 'w99-long', toDate: START })).toMatchObject({ ok: false, limit: 'invalidTarget' });
    expect(run(p, { type: 'moveSession', sessionId: 'w01-short', toDate: 'tomorrow' })).toMatchObject({ ok: false, limit: 'invalidTarget' });
  });

  test('moveOptions lists free days that keep a rest day on both sides', () => {
    const opts = moveOptions(mkPlan(), 'w01-short', addDays(START, 1), []);
    expect(opts).toEqual([addDays(START, 2), addDays(START, 3), addDays(START, 5)]);
  });
});

describe('skipSession and dropForNoRoom', () => {
  test('skip marks skipped; a done session cannot be skipped', () => {
    const r = ok(run(mkPlan(), { type: 'skipSession', sessionId: 'w01-short' }));
    expect(session(r.next, 'w01-short').status).toBe('skipped');
    const done = mkPlan();
    done.weeks[0].sessions[1].status = 'done';
    expect(run(done, { type: 'skipSession', sessionId: 'w01-short' })).toMatchObject({ ok: false, limit: 'invalidTarget' });
  });

  test('no room: keeps the long run and drops the other; in a benchmark week keeps the benchmark', () => {
    const p = mkPlan();
    // Saturday-today leaves no free day for Thursday's run in week 1
    const r = dropForNoRoom(p, 'w01-short', addDays(START, 6), []);
    expect(r.ok && session(r.next, 'w01-short').status).toBe('skipped');
    const r2 = dropForNoRoom(p, 'w01-long', addDays(START, 6), []);
    // asking about the key session itself drops the other session instead
    expect(r2.ok && session(r2.next, 'w01-short').status).toBe('skipped');
    expect(r2.ok && session(r2.next, 'w01-long').status).toBe('planned');
    const bw = dropForNoRoom(p, 'w08-long', addDays(START, 7 * 7 + 6), []);
    expect(bw.ok && session(bw.next, 'w08-long').status).toBe('skipped');
    expect(bw.ok && session(bw.next, 'w08-short').status).toBe('planned');
  });

  test('refuses when there is room', () => {
    expect(dropForNoRoom(mkPlan(), 'w01-short', START, [])).toMatchObject({ ok: false, limit: 'invalidTarget' });
  });
});

describe('repeatWeek and insertLighterWeek', () => {
  test('repeatWeek inserts a copy right after and shifts later weeks; undo restores', () => {
    const p = mkPlan();
    const r = ok(run(p, { type: 'repeatWeek', weekIndex: 2 }));
    expect(r.next.weeks).toHaveLength(35);
    expect(r.next.weeks[3]).toMatchObject({ origin: 'repeat' });
    expect(r.next.weeks[3].template.planWeek).toBe(3);
    expect(r.next.weeks[4].template.planWeek).toBe(4);
    expect(r.next.weeks[4].startDate).toBe(addDays(START, 28));
    expect(undo(r.next)).toEqual(p);
    expect(undo(p)).toEqual(p);
  });

  test('a fifth building week in a row is refused', () => {
    const a = ok(run(mkPlan(), { type: 'repeatWeek', weekIndex: 1 }));
    const r = run(a.next, { type: 'repeatWeek', weekIndex: 1 });
    expect(r).toMatchObject({ ok: false, limit: 'fourBuildingWeeks' });
  });

  test('repeating a week that already passed is an invalid target', () => {
    expect(run(mkPlan(), { type: 'repeatWeek', weekIndex: 0 }, addDays(START, 10))).toMatchObject({ ok: false, limit: 'invalidTarget' });
    expect(run(mkPlan(), { type: 'repeatWeek', weekIndex: 40 })).toMatchObject({ ok: false, limit: 'invalidTarget' });
  });

  test('insertLighterWeek adds a lighter, quality-free week before a week that has not started', () => {
    const r = ok(run(mkPlan(), { type: 'insertLighterWeek', beforeWeekIndex: 10 }));
    const w = r.next.weeks[10];
    expect(w.origin).toBe('insertedLighter');
    expect(w.template.lighter).toBe(true);
    expect(w.template.long.totalKm).toBeCloseTo(6 * 0.75, 1);
    expect(w.template.short.kind).toBe('easy');
    expect(r.next.weeks[11].template.planWeek).toBe(11);
    expect(run(mkPlan(), { type: 'insertLighterWeek', beforeWeekIndex: 0 }, addDays(START, 1))).toMatchObject({ ok: false, limit: 'invalidTarget' });
  });
});

describe('changeSession', () => {
  test('a long run more than 1 km over the recent longest is refused; a smaller one is fine', () => {
    const p = mkPlan();
    expect(run(p, { type: 'changeSession', sessionId: 'w03-long', totalKm: 6 })).toMatchObject({ ok: false, limit: 'longRunStep' });
    const r = ok(run(p, { type: 'changeSession', sessionId: 'w03-long', totalKm: 3 }));
    expect(session(r.next, 'w03-long').template.totalKm).toBe(3);
    expect(session(r.next, 'w03-long').template.segments[0].distanceM).toBe(3000);
  });

  test('makeEasy turns a quality session into an easy run of the same distance', () => {
    const r = ok(run(mkPlan(), { type: 'changeSession', sessionId: 'w10-short', makeEasy: true }));
    const t = session(r.next, 'w10-short').template;
    expect(t.kind).toBe('easy');
    expect(t.totalKm).toBe(4);
    expect(t.reps).toBeUndefined();
    expect(run(mkPlan(), { type: 'changeSession', sessionId: 'w08-short', makeEasy: true })).toMatchObject({ ok: false, limit: 'invalidTarget' });
  });

  test('bad numbers, finished sessions, and the bonus size limit', () => {
    const p = mkPlan();
    expect(run(p, { type: 'changeSession', sessionId: 'w01-short', totalKm: -1 })).toMatchObject({ ok: false, limit: 'invalidTarget' });
    expect(run(p, { type: 'changeSession', sessionId: 'w01-short' })).toMatchObject({ ok: false, limit: 'invalidTarget' });
    const big = run(p, { type: 'changeSession', sessionId: 'w09-opt', totalKm: 3 }); // half of 5.5 = 2.75
    expect(big).toMatchObject({ ok: false, limit: 'bonusRunSize' });
    const fine = ok(run(p, { type: 'changeSession', sessionId: 'w09-opt', totalKm: 2.5 }));
    expect(session(fine.next, 'w09-opt').template.kind).toBe('bonus');
  });
});

describe('setRunWeekdays, setGoalTime', () => {
  test('consecutive weekdays are refused, including Saturday and Sunday', () => {
    expect(run(mkPlan(), { type: 'setRunWeekdays', longDay: 0, shortDay: 1 })).toMatchObject({ ok: false, limit: 'consecutiveDays' });
    expect(run(mkPlan(), { type: 'setRunWeekdays', longDay: 6, shortDay: 0 })).toMatchObject({ ok: false, limit: 'consecutiveDays' });
    expect(run(mkPlan(), { type: 'setRunWeekdays', longDay: 0, shortDay: 9 })).toMatchObject({ ok: false, limit: 'invalidTarget' });
  });

  test('new weekdays move the sessions that have not happened yet', () => {
    const r = ok(run(mkPlan(), { type: 'setRunWeekdays', longDay: 0, shortDay: 3 }, addDays(START, 1)));
    expect(session(r.next, 'w01-short').date).toBe(addDays(START, 3));
    expect(session(r.next, 'w02-short').date).toBe(addDays(START, 10));
    expect(r.next.profile).toMatchObject({ longDay: 0, shortDay: 3 });
    expect(validate(r.next, [])).toEqual([]);
  });

  test('setGoalTime validates and updates the goal', () => {
    const r = ok(run(mkPlan(), { type: 'setGoalTime', targetSeconds: 3300 }));
    expect(r.next.goal.targetSeconds).toBe(3300);
    expect(run(mkPlan(), { type: 'setGoalTime', targetSeconds: 100 })).toMatchObject({ ok: false, limit: 'invalidTarget' });
  });

  test('after the goal, a new target rebuilds Phase 4', () => {
    const p = mkPlan();
    p.goalReached = true;
    p.weeks.forEach((w) => w.sessions.forEach((x) => (x.status = 'done')));
    const m = advance(p, addDays(START, 7 * 34 + 3), []);
    const r = ok(run(m, { type: 'setGoalTime', targetSeconds: 3300 }, addDays(START, 7 * 34 + 3)));
    expect(r.next.goalReached).toBe(false);
    const cur = r.next.weeks.findIndex((w) => w.startDate > addDays(START, 7 * 34 + 3));
    expect(r.next.weeks[cur].template.planWeek).toBe(23);
    expect(r.next.weeks.filter((w) => w.startDate > addDays(START, 7 * 34 + 3)).map((w) => w.template.planWeek)).toEqual([23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34]);
  });
});

describe('bringTimeTrialForward', () => {
  const tenK = (id: string) => mkRun({ id, date: START, distanceM: 10050 });
  const base = () => {
    const p = mkPlan();
    p.benchmarks = [{ date: START, distanceKm: 5, seconds: 1700, predicted10kSeconds: 3540 }];
    return p;
  };
  const today = () => addDays(START, 7 * 23 + 1);

  test('needs two 10 km runs and a benchmark predicting 60:00 or better', () => {
    expect(run(base(), { type: 'bringTimeTrialForward' }, today(), [tenK('a')])).toMatchObject({ ok: false, limit: 'invalidTarget' });
    const slow = mkPlan();
    slow.benchmarks = [{ date: START, distanceKm: 5, seconds: 1800, predicted10kSeconds: 3700 }];
    expect(run(slow, { type: 'bringTimeTrialForward' }, today(), [tenK('a'), tenK('b')])).toMatchObject({ ok: false, limit: 'invalidTarget' });
  });

  test('the time trial replaces the long run of the week after the next lighter week', () => {
    const r = ok(run(base(), { type: 'bringTimeTrialForward' }, today(), [tenK('a'), tenK('b')]));
    // today is in plan week 24; next lighter week is 26 (index 25); trial goes in index 26.
    expect(r.next.weeks).toHaveLength(27);
    const w = r.next.weeks[26];
    expect(w.sessions[0].template.kind).toBe('timeTrial');
    expect(w.template.milestone).toBe('goal');
    expect(w.sessions[1].template.reps).toBeUndefined(); // only one quality session in the week
    expect(validate(r.next, [])).toEqual([]);
  });
});
