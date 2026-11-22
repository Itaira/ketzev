import type { PlanState, RunRecord, SafetyLimit, ScheduledWeek } from '@/domain/types';
import { diffDays } from './dates';
import { longRef, runDays, sessionKm } from './measure';
import { isQualitySession } from './sessions';
import { isBuilding, longOf, notRun, shortOf, weekIndexOf } from './weeks';

export interface Violation {
  limit: SafetyLimit;
  weekIndex: number;
  message: string;
}

const km = (n: number) => `${Math.round(n * 10) / 10} km`;

function longSteps(state: PlanState, runs: RunRecord[]): Violation[] {
  const out: Violation[] = [];
  state.weeks.forEach((w, i) => {
    const l = longOf(w);
    if (notRun(l)) return;
    const value = sessionKm(l, runs);
    const allowed = Math.min(12, longRef(state, runs, i) + 1);
    const eps = l.status === 'done' ? 0.05 : 1e-9;
    if (value > allowed + eps) {
      out.push({
        limit: 'longRunStep',
        weekIndex: i,
        message: `The long run in week ${i + 1} (${km(value)}) is more than the allowed ${km(allowed)}: at most 1 km longer than the longest run of the previous four weeks, and never over 12 km.`,
      });
    }
  });
  return out;
}

function consecutive(state: PlanState, runs: RunRecord[]): Violation[] {
  const days = runDays(state, runs);
  const out: Violation[] = [];
  for (let i = 1; i < days.length; i++) {
    if (diffDays(days[i], days[i - 1]) === 1) {
      out.push({
        limit: 'consecutiveDays',
        weekIndex: weekIndexOf(state, days[i]),
        message: `There are runs on consecutive days (${days[i - 1]} and ${days[i]}). Every run needs a rest day on both sides, including across the week boundary.`,
      });
    }
  }
  return out;
}


/** Quality sessions in a week; a Phase 4 long run with a faster finish is the one exemption. */
function qualityCount(w: ScheduledWeek): number {
  const l = longOf(w);
  const s = shortOf(w);
  let n = 0;
  if (!notRun(l) && isQualitySession(l.template) && !(l.template.fastFinish && w.template.phase === 4)) n++;
  if (!notRun(s) && isQualitySession(s.template)) n++;
  return n;
}

function quality(state: PlanState): Violation[] {
  const out: Violation[] = [];
  const fast = state.weeks.map((w) => !notRun(longOf(w)) && !!longOf(w).template.fastFinish);
  state.weeks.forEach((w, i) => {
    if (qualityCount(w) > 1) {
      out.push({ limit: 'oneQualityPerWeek', weekIndex: i, message: `Week ${i + 1} has more than one quality session. One a week is the limit.` });
    }
    const window = fast.slice(Math.max(0, i - 3), i + 1).filter(Boolean).length;
    if (fast[i] && window > 2) {
      out.push({ limit: 'oneQualityPerWeek', weekIndex: i, message: `A faster-finish long run is allowed in at most two of any four weeks (week ${i + 1}).` });
    }
  });
  return out;
}

function building(state: PlanState): Violation[] {
  const out: Violation[] = [];
  let run = 0;
  state.weeks.forEach((w, i) => {
    run = isBuilding(w.template) ? run + 1 : 0;
    if (run === 5) {
      out.push({ limit: 'fourBuildingWeeks', weekIndex: i, message: `Week ${i + 1} would be the fifth building week in a row. A lighter week is needed after four.` });
    }
  });
  return out;
}

function bonus(state: PlanState, runs: RunRecord[]): Violation[] {
  const out: Violation[] = [];
  const check = (distanceKm: number, weekIndex: number) => {
    if (weekIndex < 0) return;
    const w = state.weeks[weekIndex];
    const cap = Math.min(w.template.long.totalKm / 2, 4);
    if (w.template.planWeek < 5) {
      out.push({ limit: 'bonusRunSize', weekIndex, message: 'Bonus runs start from plan week 5.' });
    } else if (distanceKm > cap + 0.05) {
      out.push({ limit: 'bonusRunSize', weekIndex, message: `A bonus run is at most half of that week's long run or 4 km: ${km(cap)} here.` });
    }
  };
  for (const r of runs) if (r.kind === 'bonus') check(r.distanceM / 1000, weekIndexOf(state, r.date));
  state.weeks.forEach((w, i) => {
    const o = w.sessions.find((s) => s.slot === 'optional');
    if (o && o.template.kind === 'bonus' && o.status === 'planned') check(o.template.totalKm, i);
  });
  return out;
}

export function validate(state: PlanState, runs: RunRecord[]): Violation[] {
  return [...longSteps(state, runs), ...consecutive(state, runs), ...quality(state), ...building(state), ...bonus(state, runs)];
}
