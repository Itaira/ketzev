import type {
  PlanState,
  ScheduledSession,
  ScheduledWeek,
  SessionSlot,
  WeekTemplate,
} from '@/domain/types';
import { addDays } from './dates';
import { easyRun, floorTenth } from './sessions';
import { clone } from './util';

export const slotOf = (w: ScheduledWeek, slot: SessionSlot): ScheduledSession => w.sessions.find((s) => s.slot === slot)!;
export const longOf = (w: ScheduledWeek) => slotOf(w, 'long');
export const shortOf = (w: ScheduledWeek) => slotOf(w, 'short');

/** Missed or skipped: the run did not happen. */
export const notRun = (s: ScheduledSession | undefined) => !!s && (s.status === 'missed' || s.status === 'skipped');

export const weekEnd = (w: ScheduledWeek) => addDays(w.startDate, 6);

export function findSession(state: PlanState, id: string | undefined): { week: ScheduledWeek; session: ScheduledSession } | null {
  if (!id) return null;
  for (const week of state.weeks) {
    const session = week.sessions.find((s) => s.id === id);
    if (session) return { week, session };
  }
  return null;
}

export function weekIndexOf(state: PlanState, date: string): number {
  return state.weeks.findIndex((w) => date >= w.startDate && date <= weekEnd(w));
}

/** Index of the last week that has started on `today`, or -1. */
export function lastStartedIndex(state: PlanState, today: string): number {
  let idx = -1;
  state.weeks.forEach((w, i) => {
    if (w.startDate <= today) idx = i;
  });
  return idx;
}

/** A building week is any week that is neither lighter nor a taper. */
export const isBuilding = (t: WeekTemplate) => !t.lighter && !t.taper;

/** A lighter copy of a week: both sessions 25% shorter (rounded down), no quality, no faster finish. */
export function lighterWeekTemplate(t: WeekTemplate): WeekTemplate {
  const copy = clone(t);
  copy.lighter = true;
  delete copy.milestone;
  copy.long = easyRun(floorTenth(t.long.totalKm * 0.75), false, 'easy', 'long');
  copy.short = easyRun(floorTenth(t.short.totalKm * 0.75), t.short.strides);
  return copy;
}

/** Marker text for engine rules that fire once per week: the week's start date goes into the summary. */
export function marker(kind: 'long' | 'bench', weekStart: string): string {
  return `[${kind} ${weekStart}]`;
}

export function hasMarker(state: PlanState, kind: 'long' | 'bench', weekStart: string): boolean {
  const m = marker(kind, weekStart);
  return state.history.some((h) => h.action.type === 'engine' && h.summary.includes(m));
}


/** Records an engine change with a snapshot of the weeks as they were before it. */
export function pushEngine(state: PlanState, before: ScheduledWeek[], reason: import('@/domain/types').EngineReason, summary: string, at: number): void {
  state.history.push({ at, action: { type: 'engine', reason }, summary, before });
}
