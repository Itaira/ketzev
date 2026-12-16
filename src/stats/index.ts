import type { PlanState, RunRecord, ScheduledSession, ScheduledWeek } from '@/domain/types';
import { addDays } from '@/plan';
import type {
  Achievement,
  GridDay,
  GridState,
  LongRunPoint,
  PacePoint,
  PersonalRecords,
  Rec,
  SkylineWeek,
  Totals,
  WeekSummary,
  WeeklyDistance,
} from './types';

export type * from './types';

// ───────────── helpers ─────────────

function dow(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

const weekStart = (date: string) => addDays(date, -dow(date));
const weekEndOf = (start: string) => addDays(start, 6);
const main = (w: ScheduledWeek): ScheduledSession[] => w.sessions.filter((s) => s.slot !== 'optional');
const sumKm = (ss: ScheduledSession[]) => ss.reduce((a, s) => a + (s.template.totalKm || 0), 0);
const kmOf = (r: RunRecord) => (r.distanceM || 0) / 1000;
const kmInRange = (runs: RunRecord[], from: string, to: string) =>
  runs.filter((r) => r.date >= from && r.date <= to).reduce((a, r) => a + kmOf(r), 0);
const isComplete = (w: ScheduledWeek) => {
  const m = main(w);
  return m.length > 0 && m.every((s) => s.status === 'done');
};
const byDate = (a: RunRecord, b: RunRecord) =>
  a.date < b.date ? -1 : a.date > b.date ? 1 : a.startedAt - b.startedAt;

// ───────────── weekly distances ─────────────

export function weeklyDistances(
  runs: RunRecord[],
  plan: PlanState | null,
  today: string,
  weeks = 12,
): WeeklyDistance[] {
  const current = weekStart(today);
  const out: WeeklyDistance[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(current, -7 * i);
    const pw = plan?.weeks.find((w) => w.startDate === start);
    out.push({
      start,
      doneKm: kmInRange(runs, start, weekEndOf(start)),
      plannedKm: pw ? sumKm(main(pw)) : null,
      isCurrent: i === 0,
    });
  }
  return out;
}

// ───────────── plan skyline ─────────────

export function planSkyline(plan: PlanState, runs: RunRecord[], today: string): SkylineWeek[] {
  return plan.weeks.map((w) => {
    const end = weekEndOf(w.startDate);
    const long = w.sessions.find((s) => s.slot === 'long');
    const item: SkylineWeek = {
      index: w.index,
      startDate: w.startDate,
      phase: w.template.phase,
      lighter: w.template.lighter,
      plannedKm: sumKm(main(w)),
      longKm: long ? long.template.totalKm : 0,
      doneKm: kmInRange(runs, w.startDate, end),
      state: today > end ? 'past' : today >= w.startDate ? 'current' : 'future',
    };
    if (w.template.milestone) item.milestone = w.template.milestone;
    return item;
  });
}

// ───────────── personal records ─────────────

export function personalRecords(runs: RunRecord[]): PersonalRecords {
  const rec = (r: RunRecord, value: number): Rec => ({ value, date: r.date, runId: r.id });
  const out: PersonalRecords = {
    longestRun: null,
    longestDuration: null,
    fastestKm: null,
    best3k: null,
    best5k: null,
    best10k: null,
  };
  const higher = (cur: Rec | null, r: RunRecord, v: number) => (v > 0 && (!cur || v > cur.value) ? rec(r, v) : cur);
  const lower = (cur: Rec | null, r: RunRecord, v: number) => (v > 0 && (!cur || v < cur.value) ? rec(r, v) : cur);
  for (const r of runs) {
    out.longestRun = higher(out.longestRun, r, kmOf(r));
    if (r.manual) continue;
    out.longestDuration = higher(out.longestDuration, r, r.movingSeconds || 0);
    for (const s of r.splits ?? []) {
      if (s.partialM === undefined) out.fastestKm = lower(out.fastestKm, r, s.seconds);
    }
    if (r.timed) {
      const { distanceKm, seconds } = r.timed;
      if (distanceKm === 3) out.best3k = lower(out.best3k, r, seconds);
      else if (distanceKm === 5) out.best5k = lower(out.best5k, r, seconds);
      else if (distanceKm === 10) out.best10k = lower(out.best10k, r, seconds);
    }
  }
  return out;
}

// ───────────── pace trend ─────────────

export function paceTrend(runs: RunRecord[]): PacePoint[] {
  return runs
    .filter((r) => !r.manual && (r.kind === 'easy' || r.kind === 'long' || r.kind === 'free') && r.distanceM >= 1000)
    .sort(byDate)
    .map((r) => ({ date: r.date, runId: r.id, secPerKm: r.avgPaceSecPerKm, km: kmOf(r) }));
}

// ───────────── consistency grid ─────────────

export function consistencyGrid(plan: PlanState, runs: RunRecord[], today: string, weeks = 12): GridDay[][] {
  const current = weekStart(today);
  const sessions = plan.weeks.flatMap((w) => w.sessions);
  const grid: GridDay[][] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(current, -7 * i);
    const row: GridDay[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, d);
      const here = sessions.filter((s) => s.date === date);
      const mainS = here.find((s) => s.slot !== 'optional');
      let state: GridState;
      if (mainS) {
        state = mainS.status === 'planned' ? (date >= today ? 'planned' : 'missed') : mainS.status;
      } else if (
        here.some((s) => s.slot === 'optional' && s.status === 'done') ||
        runs.some((r) => r.date === date && r.kind === 'free')
      ) {
        state = 'optionalDone';
      } else {
        state = date > today ? 'future' : 'rest';
      }
      row.push({ date, state });
    }
    grid.push(row);
  }
  return grid;
}

// ───────────── week summary, streak ─────────────

export function weekSummary(week: ScheduledWeek, runs: RunRecord[]): WeekSummary {
  const m = main(week);
  const done = m.filter((s) => s.status === 'done').length;
  return {
    plannedKm: sumKm(m),
    doneKm: kmInRange(runs, week.startDate, weekEndOf(week.startDate)),
    sessionsPlanned: m.length,
    sessionsDone: done,
    complete: m.length > 0 && done === m.length,
  };
}

export function streakWeeks(plan: PlanState, today: string): number {
  const started = plan.weeks.filter((w) => w.startDate <= today);
  let streak = 0;
  for (let i = started.length - 1; i >= 0; i--) {
    const w = started[i];
    const isCurrent = weekEndOf(w.startDate) >= today;
    if (isComplete(w)) streak++;
    else if (!isCurrent) break;
  }
  return streak;
}

// ───────────── totals, long runs ─────────────

export function totals(runs: RunRecord[]): Totals {
  return {
    runs: runs.length,
    km: runs.reduce((a, r) => a + kmOf(r), 0),
    seconds: runs.reduce((a, r) => a + (r.movingSeconds || 0), 0),
  };
}

export function longRunProgress(plan: PlanState, runs: RunRecord[]): LongRunPoint[] {
  return plan.weeks.map((w) => {
    const long = w.sessions.find((s) => s.slot === 'long');
    const run = long?.status === 'done' && long.runId ? runs.find((r) => r.id === long.runId) : undefined;
    return { index: w.index, plannedKm: long ? long.template.totalKm : 0, doneKm: run ? kmOf(run) : null };
  });
}

// ───────────── achievements ─────────────

export function achievements(plan: PlanState | null, runs: RunRecord[]): Achievement[] {
  const sorted = [...runs].sort(byDate);
  const out: Achievement[] = [];
  const cap = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

  const longest = sorted.reduce((a, r) => Math.max(a, kmOf(r)), 0);
  const totalKm = sorted.reduce((a, r) => a + kmOf(r), 0);

  const firstReaching = (pick: (r: RunRecord, i: number, cum: number) => number, target: number): string | null => {
    let cum = 0;
    for (let i = 0; i < sorted.length; i++) {
      cum += kmOf(sorted[i]);
      if (pick(sorted[i], i, cum) >= target) return sorted[i].date;
    }
    return null;
  };
  const add = (id: string, group: Achievement['group'], target: number, current: number, earnedOn: string | null) =>
    out.push({ id, group, target, progress: cap(current / target), earnedOn });

  add('firstRun', 'distance', 1, sorted.length, sorted[0]?.date ?? null);
  for (const [id, km] of [['run3k', 3], ['run5k', 5], ['run7k', 7], ['run10k', 10]] as const) {
    add(id, 'distance', km, longest, firstReaching((r) => kmOf(r), km));
  }

  // consistency: fully completed plan weeks
  const completedDates: string[] = [];
  for (const w of plan?.weeks ?? []) {
    if (isComplete(w)) completedDates.push(main(w).map((s) => s.date).sort().pop()!);
  }
  for (const [id, n] of [['weeks1', 1], ['weeks4', 4], ['weeks8', 8], ['weeks16', 16]] as const) {
    add(id, 'consistency', n, completedDates.length, completedDates.length >= n ? completedDates[n - 1] : null);
  }
  for (const [id, n] of [['runs10', 10], ['runs25', 25], ['runs50', 50]] as const) {
    add(id, 'consistency', n, sorted.length, sorted.length >= n ? sorted[n - 1].date : null);
  }

  for (const [id, km] of [['km25', 25], ['km50', 50], ['km100', 100], ['km250', 250]] as const) {
    add(id, 'volume', km, totalKm, firstReaching((_r, _i, cum) => cum, km));
  }

  for (const [id, dist, secs] of [['sub35five', 5, 2100], ['sub30five', 5, 1800], ['sub60ten', 10, 3600]] as const) {
    let best = Infinity;
    let earnedOn: string | null = null;
    for (const r of sorted) {
      if (r.manual || !r.timed || r.timed.distanceKm !== dist || !(r.timed.seconds > 0)) continue;
      best = Math.min(best, r.timed.seconds);
      if (earnedOn === null && r.timed.seconds < secs) earnedOn = r.date;
    }
    out.push({ id, group: 'speed', target: secs, progress: Number.isFinite(best) ? cap(secs / best) : 0, earnedOn });
  }
  return out;
}

export function newlyEarned(before: Achievement[], after: Achievement[]): Achievement[] {
  const had = new Set(before.filter((a) => a.earnedOn !== null).map((a) => a.id));
  return after.filter((a) => a.earnedOn !== null && !had.has(a.id));
}
