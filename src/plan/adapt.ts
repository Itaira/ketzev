import type { PlanState, RunRecord, ScheduledWeek } from '@/domain/types';
import { dateToMs, diffDays } from './dates';
import { lastCompletedLongKm, longRef, runFor } from './measure';
import { spliceWeeks, type NewWeek } from './schedule';
import { resized, floorTenth } from './sessions';
import { MAINTENANCE, PLAN_TEMPLATE } from './template';
import { clone } from './util';
import {
  hasMarker,
  isBuilding,
  lastStartedIndex,
  lighterWeekTemplate,
  longOf,
  marker,
  notRun,
  pushEngine,
  shortOf,
  weekEnd,
} from './weeks';

/** Reconciles runs with sessions and turns past planned sessions into missed ones (never the optional one). */
function markMissed(s: PlanState, today: string, runs: RunRecord[]): void {
  for (const w of s.weeks) {
    for (const session of w.sessions) {
      if (session.status !== 'planned') continue;
      const run = runFor(session, runs);
      if (run && run.date >= w.startDate && run.date <= weekEnd(w)) {
        session.status = 'done';
        session.runId = run.id;
      } else if (session.slot !== 'optional' && session.date < today) {
        session.status = 'missed';
      }
    }
  }
}

const unstarted = (w: ScheduledWeek, today: string) => w.startDate > today && w.sessions.every((x) => x.status === 'planned');

/** The plan week whose long run is closest to 60% of the last completed one (the lower week wins a tie). */
function closestTo60(lastKm: number, upTo: number): number {
  let best = 1;
  let bestGap = Infinity;
  for (const t of PLAN_TEMPLATE.slice(0, upTo)) {
    const gap = Math.abs(t.long.totalKm - lastKm * 0.6);
    if (gap < bestGap - 1e-9) {
      best = t.planWeek;
      bestGap = gap;
    }
  }
  return best;
}

/** Long run missed: repeat the week, or step back when it keeps happening. */
function handleLongMiss(s: PlanState, today: string, runs: RunRecord[]): void {
  const cur = lastStartedIndex(s, today);
  let last = -1;
  for (let i = 0; i <= cur; i++) if (notRun(longOf(s.weeks[i]))) last = i;
  if (last < 0) return;
  for (let j = last + 1; j <= cur; j++) if (longOf(s.weeks[j]).status === 'done') return;
  const week = s.weeks[last];
  if (week.template.phase === 5 || hasMarker(s, 'long', week.startDate)) return;

  let n = 0;
  while (last - n >= 0 && notRun(longOf(s.weeks[last - n]))) n++;
  const first = s.weeks[last - n + 1];
  const p = first.template.planWeek;

  let items: NewWeek[];
  let reason: 'longRunMissed' | 'stepBackTwo' | 'stepBackLong';
  let summary: string;
  if (n === 1) {
    items = [{ template: week.template, origin: 'repeat' }];
    reason = 'longRunMissed';
    summary = `Long run missed: plan week ${p} repeats.`;
  } else if (n <= 3) {
    const start = Math.max(1, p - 2);
    items = PLAN_TEMPLATE.slice(start - 1, p).map((template) => ({ template, origin: 'stepBack' as const }));
    reason = 'stepBackTwo';
    summary = `${n} weeks without a long run: stepping back to plan week ${start}.`;
  } else {
    const lastKm = lastCompletedLongKm(s, runs, last - n + 1);
    const start = lastKm ? closestTo60(lastKm, p) : 1;
    items = PLAN_TEMPLATE.slice(start - 1, p).map((template) => ({ template, origin: 'stepBack' as const }));
    reason = 'stepBackLong';
    summary = `${n} weeks without a long run: restarting from plan week ${start}, paces 5% slower until the next benchmark.`;
    s.paceMultiplier = 1.05;
  }

  const before = clone(s.weeks);
  const at = cur + 1;
  let remove = 0;
  while (at + remove < s.weeks.length) {
    const w = s.weeks[at + remove];
    if ((w.origin === 'repeat' || w.origin === 'stepBack') && unstarted(w, today)) remove++;
    else break;
  }
  s.weeks = spliceWeeks(s, at, remove, items);
  pushEngine(s, before, reason, `${summary} ${marker('long', week.startDate)}`, dateToMs(today));
}

/** A missed benchmark replaces the Thursday session of the following week. */
function handleBenchmarkMiss(s: PlanState, today: string): void {
  const cur = lastStartedIndex(s, today);
  for (let i = 0; i <= cur && i + 1 < s.weeks.length; i++) {
    const w = s.weeks[i];
    const short = shortOf(w);
    if (short.template.kind !== 'benchmark' || !notRun(short) || notRun(longOf(w))) continue;
    if (hasMarker(s, 'bench', w.startDate)) continue;
    const next = shortOf(s.weeks[i + 1]);
    if (next.status !== 'planned') continue;
    const before = clone(s.weeks);
    next.template = clone(short.template);
    pushEngine(s, before, 'benchmarkMoved', `The missed benchmark now replaces Thursday's session next week. ${marker('bench', w.startDate)}`, dateToMs(today));
  }
}

/** After four building weeks in a row, the next one is made lighter. */
export function lightenAfterFourBuilds(s: PlanState, today: string): void {
  let run = 0;
  for (let i = 0; i < s.weeks.length; i++) {
    const w = s.weeks[i];
    if (!isBuilding(w.template)) {
      run = 0;
      continue;
    }
    const fixed = w.template.long.kind === 'timeTrial' || w.template.short.kind === 'benchmark';
    if (run >= 4 && unstarted(w, today) && !fixed) {
      const before = clone(s.weeks);
      w.template = lighterWeekTemplate(w.template);
      for (const x of w.sessions) {
        if (x.slot === 'long') x.template = clone(w.template.long);
        if (x.slot === 'short') x.template = clone(w.template.short);
      }
      pushEngine(s, before, 'forcedLighter', `Four building weeks in a row: week ${i + 1} is lighter.`, dateToMs(today));
      run = 0;
    } else {
      run++;
    }
  }
}

/** Keeps the maintenance cycle going two weeks ahead of today once the goal is reached. */
function extendMaintenance(s: PlanState, today: string): void {
  if (!s.goalReached) return;
  for (let guard = 0; guard < 60; guard++) {
    const last = s.weeks[s.weeks.length - 1];
    if (diffDays(last.startDate, today) >= 14) return;
    let trailing = 0;
    for (let i = s.weeks.length - 1; i >= 0 && s.weeks[i].origin === 'maintenance'; i--) trailing++;
    const items = Array.from({ length: 4 }, (_, k) => ({ template: MAINTENANCE[(trailing + k) % 4], origin: 'maintenance' as const }));
    s.weeks = spliceWeeks(s, s.weeks.length, 0, items);
  }
}

/** A long run may not exceed the longest run of the previous four weeks by more than 1 km (or 12 km). */
export function capFutureLongs(s: PlanState, today: string, runs: RunRecord[]): void {
  s.weeks.forEach((w, i) => {
    const l = longOf(w);
    if (l.status !== 'planned' || l.date < today || l.template.kind !== 'long') return;
    const allowed = floorTenth(Math.min(12, longRef(s, runs, i) + 1));
    if (l.template.totalKm > allowed + 1e-9) {
      const smaller = resized(l.template, allowed);
      if (smaller) l.template = smaller;
    }
  });
}

/**
 * Brings the plan up to `today`. Idempotent. This is the only place past sessions become
 * missed and the missed-week rules fire.
 */
export function advance(state: PlanState, today: string, runs: RunRecord[]): PlanState {
  const s = clone(state);
  markMissed(s, today, runs);
  if (!s.pain.stopped) {
    handleLongMiss(s, today, runs);
    handleBenchmarkMiss(s, today);
  }
  lightenAfterFourBuilds(s, today);
  extendMaintenance(s, today);
  capFutureLongs(s, today, runs);
  return s;
}

