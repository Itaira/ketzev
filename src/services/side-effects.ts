/**
 * Keeps the phone calendar and the reminders in step with the plan. Runs a moment
 * after any change to the plan, profile or settings, so a burst of changes syncs once.
 */
import { currentZones } from '@/plan';
import { getState, resolveLang, subscribe } from '@/state/store';

import { syncCalendar } from './calendar';
import { syncReminders } from './reminders';

let timer: ReturnType<typeof setTimeout> | null = null;
let last: unknown[] = [];

function run() {
  const s = getState();
  if (!s.ready || !s.plan) return;
  const lang = resolveLang(s.profile);
  const zones = currentZones(s.plan);
  if (s.settings.calendarEnabled && s.settings.calendarId) {
    syncCalendar({ plan: s.plan, zones, profile: s.profile, lang, calendarId: s.settings.calendarId, today: s.today });
  }
  syncReminders({ plan: s.plan, zones, profile: s.profile, lang, today: s.today, enabled: s.settings.remindersEnabled });
}

export function startSideEffects(): () => void {
  return subscribe(() => {
    const s = getState();
    const next = [s.plan, s.profile, s.settings.calendarEnabled, s.settings.calendarId, s.settings.remindersEnabled, s.today];
    if (next.every((v, i) => v === last[i])) return;
    last = next;
    if (timer) clearTimeout(timer);
    timer = setTimeout(run, 800);
  });
}
