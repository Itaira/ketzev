import type { PlanState, RunRecord, ScheduledSession } from '@/domain/types';
import { addDays } from './dates';
import { advance } from './adapt';
import { createPlan } from './schedule';
import { recordRun } from './record';

export const START = '2026-11-22'; // a Sunday

export function mkPlan(feel: 'hard' | 'moderate' | 'comfortable' = 'moderate'): PlanState {
  return createPlan({
    startDate: START,
    profile: { feel, longDay: 0, shortDay: 4 },
    goal: { distanceKm: 10, targetSeconds: 3600 },
  });
}

export function mkRun(over: Partial<RunRecord> & { id: string; date: string }): RunRecord {
  const distanceM = over.distanceM ?? 5000;
  return {
    startedAt: 0,
    endedAt: 0,
    kind: 'free',
    distanceM,
    movingSeconds: Math.round((distanceM / 1000) * 400),
    avgPaceSecPerKm: 400,
    splits: [],
    ...over,
  };
}

export function session(state: PlanState, id: string): ScheduledSession {
  for (const w of state.weeks) for (const s of w.sessions) if (s.id === id) return s;
  throw new Error('no session ' + id);
}

/** Records a run for one session at its planned distance (or `km`). */
export function doSession(
  state: PlanState,
  runs: RunRecord[],
  id: string,
  over: Partial<RunRecord> = {},
  km?: number,
): { state: PlanState; runs: RunRecord[] } {
  const s = session(state, id);
  const run = mkRun({
    id: 'r-' + id,
    date: s.date,
    sessionId: id,
    kind: s.template.kind,
    distanceM: Math.round((km ?? s.template.totalKm) * 1000),
    ...over,
  });
  const all = [...runs, run];
  return { state: recordRun(state, run, all), runs: all };
}

/** Completes both main sessions of calendar weeks 0..n-1. */
export function completeWeeks(state: PlanState, n: number): { state: PlanState; runs: RunRecord[] } {
  let st = state;
  let runs: RunRecord[] = [];
  for (let i = 0; i < n; i++) {
    for (const slot of ['long', 'short']) {
      const id = st.weeks[i].sessions.find((s) => s.slot === slot)!.id;
      ({ state: st, runs } = doSession(st, runs, id));
    }
  }
  return { state: st, runs };
}

/** Runs advance on the Monday after calendar week `idx` began (its long day has passed). */
export function monday(state: PlanState, idx: number): string {
  return addDays(state.weeks[idx].startDate, 1);
}

export function advanceTo(state: PlanState, today: string, runs: RunRecord[] = []): PlanState {
  return advance(state, today, runs);
}
