import type { PlanState, ScheduledSession, ScheduledWeek } from '@/domain/types';
import { weekEnd } from './weeks';

export function weekOf(state: PlanState, date: string): ScheduledWeek | null {
  return state.weeks.find((w) => date >= w.startDate && date <= weekEnd(w)) ?? null;
}

export function sessionsOn(state: PlanState, date: string): ScheduledSession[] {
  return state.weeks.flatMap((w) => w.sessions).filter((s) => s.date === date);
}

/** The next planned long or short session on or after `today`; null when runs are stopped for pain. */
export function nextSession(state: PlanState, today: string): ScheduledSession | null {
  if (state.pain.stopped) return null;
  let best: ScheduledSession | null = null;
  for (const w of state.weeks) {
    for (const s of w.sessions) {
      if (s.slot === 'optional' || s.status !== 'planned' || s.date < today) continue;
      if (!best || s.date < best.date) best = s;
    }
  }
  return best;
}
