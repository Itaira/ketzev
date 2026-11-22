import type { Lang, PaceRange, PaceZones, PlanState, Profile, RunRecord } from '@/domain/types';

import { addDays, fmtKm, fmtPace, weekday } from './dates';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const range = (r: PaceRange) => `${fmtPace(r.fast)}-${fmtPace(r.slow)} min/km`;

/** Safety limits, verbatim from the design spec (section 4). */
const SAFETY_LIMITS = [
  'A long run is never more than 1 km longer than the longest run of the previous four weeks, and never over 12 km in this plan.',
  'No runs on consecutive days, including across the week boundary.',
  'One quality session a week at most. A quality session is any run with steady, tempo, goal-pace or 5K-pace running, or a benchmark. In Phase 4 only, the long run may also carry a faster finish in at most two of any four weeks.',
  'Never more than four building weeks in a row.',
  "A bonus run is never longer than half that week's long run or 4 km.",
];

const GUARD = `You are an AI running coach for one runner. You are not a doctor, dietitian or physiotherapist.

Scope: training and general food guidance only. If the runner mentions pain, an injury, illness, symptoms, medication, supplements, weight loss or any other medical question, give a short answer that sends them to a suitable professional (a doctor or physiotherapist) and stop there. Never diagnose, never treat, never claim certainty about their health. The app has its own fixed pain rules; do not override them.`;

const HOW_TO_CHANGE = `Changing the plan: you can change the plan only by calling the provided functions. Propose one change at a time, and explain the reason in one or two sentences before you call the function. The app checks every change against these safety limits, and the runner must confirm it before anything changes:
${SAFETY_LIMITS.map((l, i) => `${i + 1}. ${l}`).join('\n')}
If a change is blocked you will be told why; then suggest something else. You cannot set or move the finish date of the plan. Use only session ids and dates listed below.`;

const STYLE = `Style: reply in the language the runner writes in. Be brief and concrete. Use km and min/km.`;

export function buildSystemInstruction(a: {
  state: PlanState;
  runs: RunRecord[];
  zones: PaceZones;
  profile: Profile;
  today: string;
  lang: Lang;
}): string {
  const { state, runs, zones, profile, today, lang } = a;
  const out: string[] = [GUARD, HOW_TO_CHANGE, STYLE, ''];

  out.push('Context');
  out.push(`App language: ${lang === 'he' ? 'Hebrew' : 'English'}. Today: ${today} (${DAY_NAMES[weekday(today)]}).`);
  out.push(`Goal: run ${state.goal.distanceKm} km in under ${fmtPace(state.goal.targetSeconds)}.`);

  const cur = state.weeks.find((w) => w.startDate <= today && today < addDays(w.startDate, 7));
  if (cur) {
    out.push(
      `Now: calendar week ${cur.index + 1} (plan week ${cur.template.planWeek}), phase ${cur.template.phase}${cur.template.lighter ? ', a lighter week' : ''}.`,
    );
  } else {
    out.push(today < state.startDate ? 'The plan has not started yet.' : 'Today is outside the scheduled weeks.');
  }

  if (profile.shareBodyWithCoach) {
    out.push(`Runner: height ${profile.heightCm} cm, weight ${profile.weightKg} kg.`);
  }

  const end = addDays(today, 14);
  out.push('', 'Sessions in the next 14 days (id, date, kind, km, status):');
  const sessions = state.weeks
    .flatMap((w) => w.sessions)
    .filter((s) => s.date >= today && s.date < end)
    .sort((x, y) => x.date.localeCompare(y.date));
  if (sessions.length === 0) out.push('- none');
  for (const s of sessions) {
    out.push(
      `- ${s.id}, ${s.date} ${DAY_NAMES[weekday(s.date)]}, ${s.template.kind}, ${fmtKm(s.template.totalKm)} km, ${s.status}`,
    );
  }

  const from = addDays(today, -28);
  out.push('', 'Runs in the last 28 days (date, kind, distance, pace, effort, note):');
  const recent = runs.filter((r) => r.date >= from && r.date <= today).sort((x, y) => x.date.localeCompare(y.date));
  if (recent.length === 0) out.push('- none');
  for (const r of recent) {
    const parts = [
      r.date,
      r.kind,
      `${fmtKm(r.distanceM / 1000)} km`,
      r.avgPaceSecPerKm > 0 ? `${fmtPace(r.avgPaceSecPerKm)} min/km` : 'no pace',
      r.effort !== undefined ? `effort ${r.effort}/10` : 'no effort rating',
    ];
    if (r.note) parts.push(`note: "${r.note.replace(/\s+/g, ' ').trim()}"`);
    out.push(`- ${parts.join(', ')}`);
  }

  out.push('', 'Current pace ranges:');
  out.push(`- easy ${range(zones.easy)}`);
  out.push(`- steady ${range(zones.steady)}`);
  out.push(`- tempo ${range(zones.tempo)}`);
  out.push(`- goal pace ${range(zones.goal)}`);
  out.push(`- 5K pace ${range(zones.fiveK)}`);

  out.push('', `Food preferences: ${profile.foodPrefs.length ? profile.foodPrefs.join(', ') : 'none stated'}.`);
  out.push(`Allergies: ${profile.allergies.trim() || 'none stated'}.`);

  return out.join('\n');
}
