/**
 * Workout events in the phone calendar. The owner picks the calendar; picking an
 * existing Google calendar makes workouts appear in Google Calendar. The app
 * remembers which events it created and only ever edits or removes those.
 */
import * as Calendar from 'expo-calendar';

import type { Lang, PaceZones, PlanState, Profile, ScheduledSession } from '@/domain/types';
import { estimateMinutes, fuelFor } from '@/fuel';
import { describeSession, fmtKm, fmtPaceRange, makeT } from '@/i18n';
import { addDays } from '@/plan';
import * as db from '@/storage/db';

const LINKS_KEY = 'calendarLinks';
/** How far ahead events are kept. The plan can change, so not the whole 34 weeks. */
const WINDOW_DAYS = 28;

type Links = Record<string, string>; // session id → event id

function at(date: string, time: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

/** Asks for full calendar access (write-only cannot read back the app's own events) and shows the system picker. */
export async function chooseCalendar(): Promise<{ id: string; title: string } | null> {
  const permission = await Calendar.requestCalendarPermissions();
  if (permission.status !== 'granted') return null;
  const picked = await Calendar.presentPicker();
  return picked ? { id: picked.id, title: picked.title ?? '' } : null;
}

function wanted(session: ScheduledSession, zones: PaceZones, profile: Profile, lang: Lang) {
  const t = makeT(lang);
  const words = describeSession(session.template, zones, t);
  const minutes = Math.max(15, Math.round(estimateMinutes(session.template, zones)) + 10);
  const startDate = at(session.date, profile.startTime);
  const fuel = fuelFor({ today: session, tomorrow: null, profile, zones, lang });
  return {
    title: `${t('appName')} · ${fmtKm(session.template.totalKm)} ${t('km')} ${words.name}`,
    startDate,
    endDate: new Date(startDate.getTime() + minutes * 60000),
    notes: [words.pace ? `${fmtPaceRange(words.pace)} /km` : null, ...words.lines, fuel.short].filter(Boolean).join('\n'),
  };
}

let running = false;

export async function syncCalendar(input: {
  plan: PlanState;
  zones: PaceZones;
  profile: Profile;
  lang: Lang;
  calendarId: string;
  today: string;
}): Promise<void> {
  if (running) return;
  running = true;
  try {
    const permission = await Calendar.getCalendarPermissions();
    if (permission.status !== 'granted') return;
    const calendars = await Calendar.getCalendars();
    const calendar = calendars.find((c) => c.id === input.calendarId);
    if (!calendar) return;

    const links: Links = db.getDoc<Links>(LINKS_KEY) ?? {};
    const until = addDays(input.today, WINDOW_DAYS);
    const existing = await Calendar.listEvents([calendar.id], at(addDays(input.today, -60), '00:00'), at(addDays(until, 7), '23:59'));
    const byId = new Map(existing.map((e) => [e.id, e]));

    const sessions = input.plan.weeks
      .flatMap((w) => w.sessions)
      .filter((s) => s.slot !== 'optional' && s.status === 'planned' && s.date >= input.today && s.date <= until);
    const keep = new Set(sessions.map((s) => s.id));

    // Remove events for sessions that are done, skipped, moved out of the window or gone.
    for (const [sessionId, eventId] of Object.entries(links)) {
      if (keep.has(sessionId)) continue;
      const event = byId.get(eventId);
      const past = event?.startDate ? new Date(event.startDate).getTime() < Date.now() : false;
      if (event && !past) await event.delete().catch(() => {});
      delete links[sessionId];
    }

    for (const session of sessions) {
      const want = wanted(session, input.zones, input.profile, input.lang);
      const event = links[session.id] ? byId.get(links[session.id]) : undefined;
      if (!event) {
        const created = await calendar.createEvent(want);
        links[session.id] = created.id;
      } else if (
        event.title !== want.title ||
        !event.startDate ||
        new Date(event.startDate).getTime() !== want.startDate.getTime() ||
        event.notes !== want.notes
      ) {
        await event.update(want);
      }
    }
    db.setDoc(LINKS_KEY, links);
  } catch {
    // The calendar is a convenience. A failure here must never break the plan.
  } finally {
    running = false;
  }
}

/** Removes every future event the app created, when the owner switches the calendar off. */
export async function removeCalendarEvents(calendarId: string, today: string): Promise<void> {
  try {
    const links: Links = db.getDoc<Links>(LINKS_KEY) ?? {};
    const ids = new Set(Object.values(links));
    const events = await Calendar.listEvents([calendarId], at(today, '00:00'), at(addDays(today, WINDOW_DAYS + 14), '23:59'));
    for (const e of events) if (ids.has(e.id)) await e.delete().catch(() => {});
    db.setDoc(LINKS_KEY, {});
  } catch {
    // nothing to remove
  }
}
