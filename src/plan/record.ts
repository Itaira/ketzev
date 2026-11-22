import type { PlanState, RunRecord, ScheduledSession, ScheduledWeek } from '@/domain/types';
import { dateToMs } from './dates';
import { capFutureLongs, lightenAfterFourBuilds } from './adapt';
import { runFor } from './measure';
import { predict10k } from './paces';
import { spliceWeeks, type NewWeek } from './schedule';
import { easyRun, floorTenth } from './sessions';
import { BLOCK_B, MAINTENANCE, PLAN_TEMPLATE } from './template';
import { clone } from './util';
import { findSession, longOf, pushEngine, weekIndexOf, lastStartedIndex } from './weeks';

/** A 5 km at or under this predicts a sub-60 10 km (28:45 for a 60:00 goal). */
const GATE_RATIO = 1725 / 3600;

type Found = { week: ScheduledWeek; session: ScheduledSession };

function recordBenchmark(s: PlanState, run: RunRecord): void {
  if (!run.timed || s.benchmarks.some((b) => b.runId === run.id)) return;
  s.benchmarks.push({
    date: run.date,
    distanceKm: run.timed.distanceKm,
    seconds: run.timed.seconds,
    predicted10kSeconds: Math.round(predict10k(run.timed.distanceKm, run.timed.seconds)),
    runId: run.id,
  });
  s.paceMultiplier = 1;
}

const effortOf = (s: PlanState, session: ScheduledSession, runs: RunRecord[]): number | undefined => runFor(session, runs)?.effort;

/** Long run rated 9–10 two weeks running: repeat the week instead of progressing. */
function effortRule(s: PlanState, found: Found, run: RunRecord, runs: RunRecord[]): void {
  const { week, session } = found;
  if (session.slot !== 'long' || session.template.kind === 'timeTrial' || (run.effort ?? 0) < 9) return;
  const prev = s.weeks[week.index - 1];
  if (!prev) return;
  const prevLong = longOf(prev);
  if (prevLong.status !== 'done' || (effortOf(s, prevLong, runs) ?? 0) < 9) return;
  const next = s.weeks[week.index + 1];
  if (next && next.origin === 'repeat' && next.template.planWeek === week.template.planWeek) return;
  const before = clone(s.weeks);
  s.weeks = spliceWeeks(s, week.index + 1, 0, [{ template: week.template, origin: 'repeat' }]);
  pushEngine(s, before, 'effortRepeat', `Two hard long runs in a row: plan week ${week.template.planWeek} repeats.`, dateToMs(run.date));
}

/** The next two planned long or short sessions become easy runs at half distance. */
function halveNextSessions(s: PlanState, after: ScheduledSession | undefined, date: string): void {
  const upcoming = s.weeks
    .flatMap((w) => w.sessions)
    .filter((x) => x.slot !== 'optional' && x.status === 'planned' && x.date >= date && x.id !== after?.id)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(0, 2);
  for (const x of upcoming) x.template = easyRun(floorTenth(x.template.totalKm / 2));
}

function startPause(s: PlanState, run: RunRecord, found: Found | null): void {
  const before = clone(s.weeks);
  const idx = found ? found.week.index : weekIndexOf(s, run.date);
  s.pain = { active: true, painFreeRuns: 0, stopped: false, ...(idx >= 0 ? { pausedWeekIndex: idx } : {}) };
  halveNextSessions(s, found?.session, run.date);
  pushEngine(s, before, 'painPause', 'Pain reported: the next two runs are easy at half distance. This is not medical advice.', dateToMs(run.date));
}

/** Ends the pause and repeats the week it began in, after the current week. */
function endPause(s: PlanState, date: string, reason: 'painResume'): void {
  const paused = s.pain.pausedWeekIndex;
  const before = clone(s.weeks);
  s.pain = { active: false, painFreeRuns: 0, stopped: false };
  if (paused === undefined || !s.weeks[paused]) return;
  const cur = Math.max(lastStartedIndex(s, date), paused);
  s.weeks = spliceWeeks(s, cur + 1, 0, [{ template: s.weeks[paused].template, origin: 'repeat' }]);
  pushEngine(s, before, reason, `Pain-free again: plan week ${s.weeks[paused].template.planWeek} repeats.`, dateToMs(date));
}

function painFlow(s: PlanState, run: RunRecord, found: Found | null): void {
  if (run.pain) {
    if (!s.pain.active) return startPause(s, run, found);
    const before = clone(s.weeks);
    s.pain = { ...s.pain, stopped: true, painFreeRuns: 0 };
    pushEngine(s, before, 'painPause', 'Pain reported again during the pause: runs are stopped. Please see a professional before running again.', dateToMs(run.date));
    return;
  }
  if (!s.pain.active || s.pain.stopped) return;
  s.pain = { ...s.pain, painFreeRuns: s.pain.painFreeRuns + 1 };
  if (s.pain.painFreeRuns >= 2) endPause(s, run.date, 'painResume');
}

/** Manual resume after a second pain report. */
export function resumeAfterPain(state: PlanState, today: string): PlanState {
  const s = clone(state);
  if (s.pain.active) endPause(s, today, 'painResume');
  return s;
}

function insertBlock(s: PlanState, at: number, items: NewWeek[], summary: string, date: string): void {
  const before = clone(s.weeks);
  s.weeks = spliceWeeks(s, at, s.weeks.length - at, items);
  pushEngine(s, before, 'extensionBlock', summary, dateToMs(date));
}

const blockB = (): NewWeek[] => BLOCK_B.map((template) => ({ template, origin: 'extensionB' as const }));

/** Week 30 gate: a 5 km slower than the threshold inserts another Block B before the final block. */
function week30Gate(s: PlanState, found: Found, run: RunRecord): void {
  const { week, session } = found;
  if (session.template.kind !== 'benchmark' || week.template.planWeek !== 30 || run.timed?.distanceKm !== 5) return;
  const threshold = Math.floor((s.goal.targetSeconds * GATE_RATIO) + 1e-9);
  if (run.timed.seconds <= threshold) return;
  if (s.weeks[week.index + 1]?.origin === 'extensionB') return;
  const before = clone(s.weeks);
  s.weeks = spliceWeeks(s, week.index + 1, 0, blockB());
  pushEngine(s, before, 'extensionBlock', 'The week 30 benchmark was slower than 28:45 for 5 km: another Block B is added with the new paces.', dateToMs(run.date));
}

function timeTrialResult(s: PlanState, found: Found, run: RunRecord): void {
  const { week, session } = found;
  if (session.template.kind !== 'timeTrial' || !run.timed) return;
  const seconds = predict10k(run.timed.distanceKm, run.timed.seconds);
  const at = week.index + 1;
  if (seconds < s.goal.targetSeconds) {
    s.goalReached = true;
    const before = clone(s.weeks);
    const items = MAINTENANCE.map((template) => ({ template, origin: 'maintenance' as const }));
    s.weeks = spliceWeeks(s, at, s.weeks.length - at, items);
    pushEngine(s, before, 'maintenance', 'Goal reached. Maintenance weeks follow.', dateToMs(run.date));
    return;
  }
  const items: NewWeek[] = [
    { template: PLAN_TEMPLATE[25], origin: 'insertedLighter' },
    ...blockB(),
    { template: PLAN_TEMPLATE[32], origin: 'extensionB' },
    { template: PLAN_TEMPLATE[33], origin: 'extensionB' },
  ];
  insertBlock(s, at, items, 'The time trial missed the goal: a lighter week, another Block B, a taper and a new time trial follow.', run.date);
}

export function recordRun(state: PlanState, run: RunRecord, runsIn: RunRecord[]): PlanState {
  const s = clone(state);
  const runs = runsIn.some((r) => r.id === run.id) ? runsIn : [...runsIn, run];
  const found = findSession(s, run.sessionId);
  if (found && found.session.status === 'done' && found.session.runId === run.id) return s;

  if (found && found.session.status !== 'done') {
    found.session.status = 'done';
    found.session.runId = run.id;
  }
  recordBenchmark(s, run);
  if (found) {
    effortRule(s, found, run, runs);
    const cur = findSession(s, found.session.id) ?? found;
    week30Gate(s, cur, run);
    timeTrialResult(s, cur, run);
  }
  painFlow(s, run, found ? (findSession(s, found.session.id) ?? found) : null);
  lightenAfterFourBuilds(s, run.date);
  capFutureLongs(s, run.date, runs);
  return s;
}
