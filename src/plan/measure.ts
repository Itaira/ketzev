import type { PlanState, RunRecord, ScheduledSession, ScheduledWeek } from '@/domain/types';
import { weekEnd, longOf } from './weeks';

export function runFor(s: ScheduledSession, runs: RunRecord[]): RunRecord | undefined {
  return (s.runId ? runs.find((r) => r.id === s.runId) : undefined) ?? runs.find((r) => r.sessionId === s.id);
}

/**
 * Kilometres a session counts for: the completed run where one exists, otherwise the plan.
 * Missed and skipped sessions count for nothing.
 */
export function sessionKm(s: ScheduledSession, runs: RunRecord[]): number {
  if (s.status === 'missed' || s.status === 'skipped') return 0;
  if (s.status === 'done') {
    const r = runFor(s, runs);
    return r ? r.distanceM / 1000 : s.template.totalKm;
  }
  return s.template.totalKm;
}

/** Longest run of one week: its sessions plus any logged run dated inside it. */
export function weekMaxKm(w: ScheduledWeek, runs: RunRecord[]): number {
  let max = 0;
  for (const s of w.sessions) max = Math.max(max, sessionKm(s, runs));
  for (const r of runs) if (r.date >= w.startDate && r.date <= weekEnd(w)) max = Math.max(max, r.distanceM / 1000);
  return max;
}

/** Distance of the most recent completed long run before week `before`, or null. */
export function lastCompletedLongKm(state: PlanState, runs: RunRecord[], before: number): number | null {
  for (let i = Math.min(before, state.weeks.length) - 1; i >= 0; i--) {
    const l = longOf(state.weeks[i]);
    if (l.status === 'done') return sessionKm(l, runs);
  }
  return null;
}

/**
 * The reference for the long-run step rule: the longest run of the previous four weeks (at least
 * 2 km). After a gap with no runs at all in those weeks, it is 60% of the last completed long run,
 * which is where the step-back rules restart.
 */
export function longRef(state: PlanState, runs: RunRecord[], index: number): number {
  let max = 0;
  for (let i = Math.max(0, index - 4); i < index; i++) max = Math.max(max, weekMaxKm(state.weeks[i], runs));
  let floor = 2;
  if (max === 0 && index > 0) {
    const last = lastCompletedLongKm(state, runs, index);
    if (last) floor = Math.max(2, last * 0.6);
  }
  return Math.max(max, floor);
}

/** Dates on which a run is, or is planned to be, sorted and unique. The optional strength session is not a run. */
export function runDays(state: PlanState, runs: RunRecord[]): string[] {
  const days = new Set<string>();
  for (const w of state.weeks) {
    for (const s of w.sessions) {
      if (s.slot === 'optional' || s.status === 'missed' || s.status === 'skipped') continue;
      const r = s.status === 'done' ? runFor(s, runs) : undefined;
      days.add(r ? r.date : s.date);
    }
  }
  for (const r of runs) days.add(r.date);
  return [...days].sort();
}
