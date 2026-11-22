import type { PlanState, Projection, RunRecord } from '@/domain/types';
import { sessionKm } from './measure';
import { startingPrediction } from './paces';
import { longOf, weekIndexOf } from './weeks';

const PLAN_LENGTH = 34;

function track(state: PlanState): Projection['track'] {
  let latest = state.benchmarks[0];
  for (const b of state.benchmarks) if (!latest || b.date >= latest.date) latest = b;
  if (!latest) return null;
  const idx = weekIndexOf(state, latest.date);
  const planWeek = idx >= 0 ? state.weeks[idx].template.planWeek : Math.min(PLAN_LENGTH, Math.max(0, idx + 1));
  const start = startingPrediction(state.profile.feel);
  const line = start + (state.goal.targetSeconds - start) * (Math.min(planWeek, PLAN_LENGTH) / PLAN_LENGTH);
  if (latest.predicted10kSeconds < line * 0.98) return 'ahead';
  if (latest.predicted10kSeconds > line * 1.02) return 'behind';
  return 'onTrack';
}

export function projection(state: PlanState, runs: RunRecord[]): Projection {
  const first10kReached = state.weeks.some((w) => w.template.milestone === 'first10k' && longOf(w).status === 'done');
  const first10k = state.weeks.find((w) => w.template.milestone === 'first10k' && longOf(w).status === 'planned');
  const trial = state.weeks.find((w) => w.template.long.kind === 'timeTrial' && longOf(w).status === 'planned');
  let longest = 2;
  for (const r of runs) longest = Math.max(longest, r.distanceM / 1000);
  for (const w of state.weeks) for (const s of w.sessions) if (s.status === 'done') longest = Math.max(longest, sessionKm(s, runs));
  return {
    first10kDate: first10kReached || !first10k ? null : longOf(first10k).date,
    goalDate: state.goalReached || !trial ? null : longOf(trial).date,
    totalWeeks: state.weeks.length,
    track: track(state),
    longestKm: longest,
  };
}
