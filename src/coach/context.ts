import type { Lang, PaceRange, PaceZones, PlanState, Profile, Projection, RunRecord } from '@/domain/types';
import { personalRecords, totals, weeklyDistances } from '@/stats';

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
  projection?: Projection;
}): string {
  const { state, runs, zones, profile, today, lang, projection } = a;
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

  const end = addDays(today, 42);
  out.push('', 'Sessions in the next 6 weeks (id, date, kind, km, status):');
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

  out.push('', ...runHistory(runs, today));
  out.push('', ...progressLines(state, runs, today, projection));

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

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
const hmm = (sec: number) => (sec >= 3600 ? `${Math.floor(sec / 3600)} h ${Math.round((sec % 3600) / 60)} min` : `${Math.round(sec / 60)} min`);

/** Most runs that get their kilometre splits listed, newest first. Older runs keep a one-line summary. */
const SPLIT_RUNS = 40;

/** Every run and strength session, oldest first, with per-km splits for the recent ones. */
export function runHistory(runs: RunRecord[], today: string): string[] {
  const all = runs.filter((r) => r.date <= today).sort((x, y) => x.date.localeCompare(y.date) || x.startedAt - y.startedAt);
  const out = ['All runs and strength sessions so far (date, kind, distance, time, pace, climb, effort, note; then km splits):'];
  if (all.length === 0) {
    out.push('- none yet');
    return out;
  }
  const withSplits = new Set(all.slice(-SPLIT_RUNS).map((r) => r.id));
  for (const r of all) {
    if (r.kind === 'strength') {
      out.push(`- ${r.date}, strength session, ${hmm(r.movingSeconds || 0)}`);
      continue;
    }
    const parts = [
      r.date,
      r.kind,
      `${fmtKm(r.distanceM / 1000)} km`,
      r.movingSeconds > 0 ? hmm(r.movingSeconds) : 'no time',
      r.avgPaceSecPerKm > 0 ? `${fmtPace(r.avgPaceSecPerKm)} min/km` : 'no pace',
    ];
    if (r.ascentM !== undefined) parts.push(`climb +${Math.round(r.ascentM)} m / -${Math.round(r.descentM ?? 0)} m`);
    if (r.timed) parts.push(`timed ${r.timed.distanceKm} km in ${mmss(r.timed.seconds)}`);
    parts.push(r.effort !== undefined ? `effort ${r.effort}/10` : 'no effort rating');
    if (r.manual) parts.push('marked done by hand, no GPS');
    if (r.note) parts.push(`note: "${r.note.replace(/\s+/g, ' ').trim()}"`);
    out.push(`- ${parts.join(', ')}`);
    if (withSplits.has(r.id) && !r.manual && r.splits?.length) {
      const splits = r.splits.map((sp) => (sp.partialM !== undefined ? `last ${sp.partialM} m ${mmss(sp.seconds)}` : `km ${sp.km} ${mmss(sp.seconds)}`));
      out.push(`  splits: ${splits.join(', ')}`);
    }
  }
  return out;
}

/** Totals, records, the last 12 weeks and where the plan is heading. */
export function progressLines(state: PlanState, runs: RunRecord[], today: string, projection?: Projection): string[] {
  const out = ['Progress:'];
  const running = runs.filter((r) => r.kind !== 'strength');
  const tot = totals(running);
  const strengthCount = runs.filter((r) => r.kind === 'strength').length;
  out.push(`- Totals: ${tot.runs} runs, ${fmtKm(tot.km)} km, ${hmm(tot.seconds)} moving; ${strengthCount} strength sessions.`);
  const pr = personalRecords(running);
  const recs: string[] = [];
  if (pr.longestRun) recs.push(`longest run ${fmtKm(pr.longestRun.value)} km (${pr.longestRun.date})`);
  if (pr.longestDuration) recs.push(`longest time ${hmm(pr.longestDuration.value)} (${pr.longestDuration.date})`);
  if (pr.fastestKm) recs.push(`fastest km ${mmss(pr.fastestKm.value)} (${pr.fastestKm.date})`);
  if (pr.best3k) recs.push(`best 3 km ${mmss(pr.best3k.value)} (${pr.best3k.date})`);
  if (pr.best5k) recs.push(`best 5 km ${mmss(pr.best5k.value)} (${pr.best5k.date})`);
  if (pr.best10k) recs.push(`best 10 km ${mmss(pr.best10k.value)} (${pr.best10k.date})`);
  out.push(`- Records: ${recs.length ? recs.join('; ') : 'none yet'}.`);
  const weeks = weeklyDistances(running, state, today, 12);
  out.push(
    `- Last 12 weeks, km done / planned (oldest first): ${weeks
      .map((w) => `${w.start} ${fmtKm(w.doneKm)}${w.plannedKm !== null ? `/${fmtKm(w.plannedKm)}` : ''}${w.isCurrent ? ' (this week)' : ''}`)
      .join('; ')}.`,
  );
  if (projection) {
    const track = projection.track === 'onTrack' ? 'on track' : projection.track ?? 'not known until the first benchmark';
    out.push(
      `- Projection: first 10 km ${projection.first10kDate ?? 'already done'}; goal attempt ${projection.goalDate ?? 'already reached'}; ${projection.totalWeeks} weeks in the plan; ${track}; longest run so far ${fmtKm(projection.longestKm)} km.`,
    );
  }
  return out;
}
