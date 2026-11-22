import type {
  Goal,
  PlanState,
  Profile,
  ScheduledSession,
  ScheduledWeek,
  SessionSlot,
  WeekTemplate,
} from '@/domain/types';
import { addDays, dayOfWeek, diffDays } from './dates';
import { PLAN_TEMPLATE, STRENGTH } from './template';
import { clone } from './util';

type Days = Pick<Profile, 'longDay' | 'shortDay'>;
export interface NewWeek {
  template: WeekTemplate;
  origin: ScheduledWeek['origin'];
}

/** "w05-long": calendar week index + 1, zero-padded. */
export function sessionId(index: number, slot: SessionSlot): string {
  return `w${String(index + 1).padStart(2, '0')}-${slot === 'optional' ? 'opt' : slot}`;
}

const adjacent = (a: number, b: number) => a === b || (a - b + 7) % 7 === 1 || (b - a + 7) % 7 === 1;

/** Tuesday, unless that is next to a run day; then the first weekday that is not. */
export function optionalDay(days: Days): number {
  const free = (d: number) => !adjacent(d, days.longDay) && !adjacent(d, days.shortDay);
  if (free(2)) return 2;
  for (let d = 0; d < 7; d++) if (free(d)) return d;
  return 2;
}

export function scheduleWeek(template: WeekTemplate, index: number, startDate: string, days: Days, origin: ScheduledWeek['origin']): ScheduledWeek {
  const t = clone(template);
  const make = (slot: SessionSlot, day: number, tpl: ScheduledSession['template']): ScheduledSession => ({
    id: sessionId(index, slot),
    slot,
    date: addDays(startDate, day),
    template: tpl,
    status: 'planned',
  });
  return {
    index,
    startDate,
    template: t,
    origin,
    sessions: [
      make('long', days.longDay, t.long),
      make('short', days.shortDay, t.short),
      make('optional', optionalDay(days), clone(STRENGTH)),
    ],
  };
}

/** Moves a week to a new calendar position, carrying its sessions (moves, skips, runs) along. */
export function shiftWeek(w: ScheduledWeek, newIndex: number, planStart: string): ScheduledWeek {
  const startDate = addDays(planStart, 7 * newIndex);
  const delta = diffDays(startDate, w.startDate);
  if (delta === 0 && newIndex === w.index) return w;
  return {
    ...w,
    index: newIndex,
    startDate,
    sessions: w.sessions.map((s) => {
      const moved: ScheduledSession = { ...s, id: sessionId(newIndex, s.slot), date: addDays(s.date, delta) };
      if (s.movedFrom) moved.movedFrom = addDays(s.movedFrom, delta);
      else delete moved.movedFrom;
      return moved;
    }),
  };
}

/**
 * Replaces `removeCount` weeks at `at` with new weeks and shifts everything after them.
 * Returns the new weeks array; the state itself is not touched.
 */
export function spliceWeeks(state: PlanState, at: number, removeCount: number, items: NewWeek[]): ScheduledWeek[] {
  const head = state.weeks.slice(0, at);
  const tail = state.weeks.slice(at + removeCount);
  const created = items.map((it, k) => scheduleWeek(it.template, at + k, addDays(state.startDate, 7 * (at + k)), state.profile, it.origin));
  const shifted = tail.map((w, k) => shiftWeek(w, at + items.length + k, state.startDate));
  return [...head, ...created, ...shifted];
}

export function createPlan(a: { startDate: string; profile: Pick<Profile, 'feel' | 'longDay' | 'shortDay'>; goal: Goal }): PlanState {
  // Weeks start on Sunday: a start date in mid-week moves to the next Sunday (never into the past).
  const dow = dayOfWeek(a.startDate);
  const startDate = dow === 0 ? a.startDate : addDays(a.startDate, 7 - dow);
  const profile = { feel: a.profile.feel, longDay: a.profile.longDay, shortDay: a.profile.shortDay };
  const weeks = PLAN_TEMPLATE.map((t, i) => scheduleWeek(t, i, addDays(startDate, 7 * i), profile, 'authored'));
  return {
    startDate,
    profile,
    goal: { ...a.goal },
    weeks,
    benchmarks: [],
    pain: { active: false, painFreeRuns: 0, stopped: false },
    paceMultiplier: 1,
    goalReached: false,
    history: [],
  };
}
