/** Local reminders: the evening before, and 90 minutes before with the snack tip. No push, no server. */
import * as Notifications from 'expo-notifications';

import type { Lang, PaceZones, PlanState, Profile } from '@/domain/types';
import { fuelFor } from '@/fuel';
import { describeSession, fmtKm, makeT } from '@/i18n';
import { addDays } from '@/plan';

/** iOS keeps at most 64 pending local notifications, so only the next two weeks are scheduled. */
const WINDOW_DAYS = 14;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function requestReminders(): Promise<boolean> {
  const p = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  return p.granted;
}

function at(date: string, hours: number, minutes: number): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, hours, minutes, 0, 0);
}

export async function syncReminders(input: {
  plan: PlanState;
  zones: PaceZones;
  profile: Profile;
  lang: Lang;
  today: string;
  enabled: boolean;
}): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!input.enabled) return;
    const permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) return;

    const t = makeT(input.lang);
    const until = addDays(input.today, WINDOW_DAYS);
    const [hh, mm] = input.profile.startTime.split(':').map(Number);
    const sessions = input.plan.weeks
      .flatMap((w) => w.sessions)
      .filter((s) => s.slot !== 'optional' && s.status === 'planned' && s.date >= input.today && s.date <= until);

    for (const session of sessions) {
      const words = describeSession(session.template, input.zones, t);
      const title = `${fmtKm(session.template.totalKm)} ${t('km')} · ${words.name}`;
      const fuel = fuelFor({ today: session, tomorrow: null, profile: input.profile, zones: input.zones, lang: input.lang });

      const eveningBefore = at(addDays(session.date, -1), 20, 0);
      if (eveningBefore.getTime() > Date.now()) {
        await Notifications.scheduleNotificationAsync({
          content: { title: `${t('tomorrow')}: ${title}`, body: `${input.profile.startTime}` },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: eveningBefore },
        });
      }
      const before = new Date(at(session.date, hh, mm).getTime() - 90 * 60000);
      if (before.getTime() > Date.now()) {
        await Notifications.scheduleNotificationAsync({
          content: { title, body: fuel.short },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: before },
        });
      }
    }
  } catch {
    // Reminders are a convenience. A failure here must never break the plan.
  }
}
