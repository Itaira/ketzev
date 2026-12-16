import type { PlanState, ScheduledWeek } from '@/domain/types';

import { PLAN_TEMPLATE } from './template';
import { clone } from './util';

/**
 * Bumped whenever the authored plan in `template.ts` changes. A plan saved on
 * the phone under an older version is refreshed the next time the app opens.
 * Version 2 is the coaching review of 2026-11-22.
 */
export const PLAN_TEMPLATE_VERSION = 2;

const REFRESHABLE: ScheduledWeek['origin'][] = ['authored', 'repeat', 'stepBack', 'extensionB'];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Brings a saved plan up to the current authored plan. Only sessions that are
 * still planned, not yet past, and untouched since they were scheduled are
 * replaced; dates, moves and ids are kept. Anything done, skipped, changed by
 * the runner or the coach, or adjusted during a pain pause is left as it is.
 */
export function refreshTemplates(state: PlanState, today: string): PlanState {
  if (state.pain.active || state.pain.stopped) return state;
  const next = clone(state);
  for (const week of next.weeks) {
    const fresh = PLAN_TEMPLATE[week.template.planWeek - 1];
    if (!fresh || !REFRESHABLE.includes(week.origin)) continue;
    for (const slot of ['long', 'short'] as const) {
      const s = week.sessions.find((x) => x.slot === slot);
      const untouched = !!s && s.status === 'planned' && s.date >= today && same(s.template, week.template[slot]);
      if (s && untouched) s.template = clone(fresh[slot]);
      // The week's own record follows only when its session did, so "untouched" stays meaningful.
      if (untouched || !s) week.template[slot] = clone(fresh[slot]);
    }
  }
  return next;
}
