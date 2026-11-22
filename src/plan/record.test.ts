/// <reference types="jest" />
import { recordRun, resumeAfterPain } from './record';
import { advance } from './adapt';
import { mkPlan, mkRun, START, doSession, session } from './testkit';
import { addDays } from './dates';

test('recordRun marks the matching session done and stores the run id', () => {
  const { state } = doSession(mkPlan(), [], 'w01-long');
  expect(session(state, 'w01-long')).toMatchObject({ status: 'done', runId: 'r-w01-long' });
  expect(session(state, 'w01-short').status).toBe('planned');
  expect(state.weeks).toHaveLength(34);
});

test('recording the same run twice is harmless', () => {
  const a = doSession(mkPlan(), [], 'w01-long');
  const b = doSession(a.state, a.runs, 'w01-long');
  expect(b.state).toEqual(a.state);
});

test('a bonus run is accepted against the optional session', () => {
  const p = mkPlan();
  const date = session(p, 'w05-opt').date;
  const run = mkRun({ id: 'b', date, sessionId: 'w05-opt', kind: 'bonus', distanceM: 2000 });
  const s = recordRun(p, run, [run]);
  expect(session(s, 'w05-opt')).toMatchObject({ status: 'done', runId: 'b' });
});

test('a timed run records a benchmark and clears the pace multiplier', () => {
  const p = { ...mkPlan(), paceMultiplier: 1.05 };
  const s = doSession(p, [], 'w08-short', { kind: 'benchmark', timed: { distanceKm: 3, seconds: 900 } }).state;
  expect(s.paceMultiplier).toBe(1);
  expect(s.benchmarks).toHaveLength(1);
  expect(s.benchmarks[0]).toMatchObject({ distanceKm: 3, seconds: 900, runId: 'r-w08-short', date: session(p, 'w08-short').date });
  expect(s.benchmarks[0].predicted10kSeconds).toBe(Math.round(900 * (10 / 3) ** 1.06));
});

test('long run rated 9-10 two weeks running repeats the week', () => {
  let { state, runs } = doSession(mkPlan(), [], 'w01-long', { effort: 9 });
  expect(state.weeks).toHaveLength(34);
  ({ state, runs } = doSession(state, runs, 'w02-long', { effort: 10 }));
  expect(state.weeks).toHaveLength(35);
  expect(state.weeks[2].origin).toBe('repeat');
  expect(state.weeks[2].template.planWeek).toBe(2);
  expect(state.history.at(-1)!.action).toEqual({ type: 'engine', reason: 'effortRepeat' });
  expect(state.weeks[3].template.planWeek).toBe(3);
});

test('effort 9 after an effort 8 week does not repeat', () => {
  let { state, runs } = doSession(mkPlan(), [], 'w01-long', { effort: 8 });
  ({ state, runs } = doSession(state, runs, 'w02-long', { effort: 9 }));
  expect(state.weeks).toHaveLength(34);
});

describe('pain flow', () => {
  const painful = () => doSession(mkPlan(), [], 'w02-long', { pain: true });

  test('pain pauses: the next two sessions become easy at half distance, no quality', () => {
    const { state } = painful();
    expect(state.pain).toEqual({ active: true, painFreeRuns: 0, stopped: false, pausedWeekIndex: 1 });
    const thu = session(state, 'w02-short').template;
    const next = session(state, 'w03-long').template;
    expect(thu).toMatchObject({ kind: 'easy', totalKm: 1.2 }); // 2.5 -> half 1.25, rounded down to 0.1
    expect(thu.segments.every((g) => g.zone === 'easy')).toBe(true);
    expect(next).toMatchObject({ kind: 'easy', totalKm: 1.7 });
    expect(session(state, 'w03-short').template.totalKm).toBe(2.5); // not touched
    expect(state.history.at(-1)!.action).toEqual({ type: 'engine', reason: 'painPause' });
  });

  test('two pain-free runs end the pause and the paused week repeats', () => {
    let { state, runs } = painful();
    ({ state, runs } = doSession(state, runs, 'w02-short', {}));
    expect(state.pain.painFreeRuns).toBe(1);
    ({ state, runs } = doSession(state, runs, 'w03-long', {}));
    expect(state.pain).toEqual({ active: false, painFreeRuns: 0, stopped: false });
    expect(state.history.at(-1)!.action).toEqual({ type: 'engine', reason: 'painResume' });
    // repeat of plan week 2 inserted after the week where the pause ended (calendar week 2)
    expect(state.weeks[3].origin).toBe('repeat');
    expect(state.weeks[3].template.planWeek).toBe(2);
    expect(state.weeks[3].template.long.totalKm).toBe(3);
    expect(state.weeks[4].template.planWeek).toBe(4);
  });

  test('a second pain report during a pause stops the plan until manual resume', () => {
    let { state, runs } = painful();
    ({ state, runs } = doSession(state, runs, 'w02-short', { pain: true }));
    expect(state.pain.stopped).toBe(true);
    expect(state.pain.active).toBe(true);
    const far = addDays(START, 60);
    const later = advance(state, far, runs);
    expect(later.weeks).toHaveLength(state.weeks.length); // no rules fire while stopped
    const resumed = resumeAfterPain(state, addDays(START, 14));
    expect(resumed.pain).toEqual({ active: false, painFreeRuns: 0, stopped: false });
    expect(resumed.weeks.some((w) => w.origin === 'repeat' && w.template.planWeek === 2)).toBe(true);
  });
});

describe('week 30 gate', () => {
  const at = (seconds: number) => doSession(mkPlan(), [], 'w30-short', { kind: 'benchmark', timed: { distanceKm: 5, seconds } }).state;

  test('28:45 passes: the final block follows', () => {
    const s = at(28 * 60 + 45);
    expect(s.weeks).toHaveLength(34);
    expect(s.benchmarks).toHaveLength(1);
  });

  test('28:46 inserts another Block B and the date moves four weeks', () => {
    const s = at(28 * 60 + 46);
    expect(s.weeks).toHaveLength(38);
    expect(s.weeks.slice(30, 34).map((w) => [w.origin, w.template.planWeek, w.template.block])).toEqual([
      ['extensionB', 27, 'B'],
      ['extensionB', 28, 'B'],
      ['extensionB', 29, 'B'],
      ['extensionB', 30, 'B'],
    ]);
    expect(s.weeks[34].template.planWeek).toBe(31);
    expect(s.weeks[34].startDate).toBe(addDays(START, 7 * 34));
    expect(s.weeks[37].template.long.kind).toBe('timeTrial');
    expect(s.history.at(-1)!.action).toEqual({ type: 'engine', reason: 'extensionBlock' });
    expect(s.history.at(-1)!.before).toHaveLength(34);
  });

  test('the gate only applies to the 5 km benchmark of plan week 30', () => {
    const s = doSession(mkPlan(), [], 'w16-short', { kind: 'benchmark', timed: { distanceKm: 5, seconds: 2000 } }).state;
    expect(s.weeks).toHaveLength(34);
  });
});

describe('time trial', () => {
  const tt = (seconds: number) => doSession(mkPlan(), [], 'w34-long', { kind: 'timeTrial', timed: { distanceKm: 10, seconds } }).state;

  test('under 60:00 reaches the goal and appends maintenance weeks', () => {
    const s = tt(3599);
    expect(s.goalReached).toBe(true);
    expect(s.weeks).toHaveLength(38);
    expect(s.weeks.slice(34).map((w) => [w.origin, w.template.long.totalKm])).toEqual([
      ['maintenance', 8],
      ['maintenance', 9],
      ['maintenance', 10],
      ['maintenance', 7],
    ]);
    expect(s.weeks[34].startDate).toBe(addDays(START, 7 * 34));
    expect(s.benchmarks[0].distanceKm).toBe(10);
  });

  test('60:00 or slower: lighter week, Block B, taper, new time trial', () => {
    const s = tt(3600);
    expect(s.goalReached).toBe(false);
    expect(s.weeks).toHaveLength(34 + 7);
    expect(s.weeks[34]).toMatchObject({ origin: 'insertedLighter' });
    expect(s.weeks[34].template.lighter).toBe(true);
    expect(s.weeks.slice(35, 39).map((w) => [w.origin, w.template.planWeek])).toEqual([
      ['extensionB', 27],
      ['extensionB', 28],
      ['extensionB', 29],
      ['extensionB', 30],
    ]);
    expect(s.weeks[39].template.taper).toBe(true);
    expect(s.weeks[40].template.long.kind).toBe('timeTrial');
    expect(s.weeks[40].sessions[0].id).toBe('w41-long');
  });
});

test('a run that starts at 23:50 on Saturday belongs to the day and week it started in', () => {
  const date = addDays(START, 6);
  const startedAt = new Date(2026, 10, 28, 23, 50).getTime();
  const run = mkRun({ id: 'late', date, startedAt, endedAt: startedAt + 40 * 60_000, kind: 'free', pain: true });
  const s = recordRun(mkPlan(), run, [run]);
  expect(s.pain.pausedWeekIndex).toBe(0); // Saturday's week, not the Sunday week it ended in
});
