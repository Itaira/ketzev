/** Read-only views over the app state that several screens share. */
import { useMemo } from 'react';

import { hero, zoneColor, zoneHeight } from '@/design/tokens';
import type { PaceZones, PlanState, Projection, ScheduledSession, ScheduledWeek, Zone } from '@/domain/types';
import { addDays, currentZones, nextSession, projection, sessionsOn, weekOf } from '@/plan';

import { useApp } from './store';

export interface TodayView {
  plan: PlanState;
  today: string;
  zones: PaceZones;
  week: ScheduledWeek | null;
  /** Today's main session if one is planned or was done today. */
  main: ScheduledSession | null;
  /** Today's optional session (strength or bonus run), if any. */
  optional: ScheduledSession | null;
  /** The next planned main session after today, when today has none left to do. */
  upcoming: ScheduledSession | null;
  tomorrow: ScheduledSession | null;
  projection: Projection;
}

export function useToday(): TodayView | null {
  const plan = useApp((s) => s.plan);
  const today = useApp((s) => s.today);
  const runs = useApp((s) => s.runs);
  return useMemo(() => {
    if (!plan) return null;
    const todays = sessionsOn(plan, today);
    const main = todays.find((s) => s.slot !== 'optional' && s.status !== 'skipped' && s.status !== 'missed') ?? null;
    const optional = todays.find((s) => s.slot === 'optional' && s.status === 'planned') ?? null;
    const tomorrow = sessionsOn(plan, addDays(today, 1)).find((s) => s.slot !== 'optional' && s.status === 'planned') ?? null;
    const next = nextSession(plan, today);
    const upcoming = main && main.status === 'planned' ? null : next && next.id !== main?.id ? next : null;
    return {
      plan,
      today,
      zones: currentZones(plan),
      week: weekOf(plan, today),
      main,
      optional,
      upcoming,
      tomorrow,
      projection: projection(plan, runs),
    };
  }, [plan, today, runs]);
}

/**
 * The colour and energy of the moving lines behind the hero. A day with a run
 * still to do is lit by that session's effort; any other day sits in a cooler,
 * quieter light. Today and the free-run screen both use this.
 */
export function heroLook(view: TodayView | null): { tint: string; energy: number } {
  const session = view?.main && view.main.status === 'planned' ? view.main : null;
  if (!session) return { tint: '#1E3A8A', energy: 0.15 };
  const t = session.template;
  const zone: Zone = t.reps?.zone ?? (t.kind === 'benchmark' ? 'timed' : t.kind === 'timeTrial' ? 'goal' : t.segments.some((s) => s.zone === 'veryEasy') ? 'veryEasy' : 'easy');
  return { tint: zone === 'easy' || zone === 'veryEasy' ? hero.cobalt : zoneColor[zone], energy: zoneHeight[zone] };
}

export function findSession(plan: PlanState | null, id: string | undefined): { session: ScheduledSession; week: ScheduledWeek } | null {
  if (!plan || !id) return null;
  for (const week of plan.weeks) {
    const session = week.sessions.find((s) => s.id === id);
    if (session) return { session, week };
  }
  return null;
}

/** Days between two local dates, b − a. */
export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}
