import type { ChangeResult, PlanAction, PlanState, RunRecord, SafetyLimit, ScheduledSession, ScheduledWeek } from '@/domain/types';
import { lightenAfterFourBuilds } from './adapt';
import { addDays, dateToMs, formatDay, isISODate } from './dates';
import { spliceWeeks } from './schedule';
import { easyRun, resized, timeTrialRun, toEasy } from './sessions';
import { PLAN_TEMPLATE } from './template';
import { clone } from './util';
import { validate } from './validate';
import { findSession, lighterWeekTemplate, longOf, shortOf, weekEnd } from './weeks';

type Outcome = { summary: string } | { limit: SafetyLimit; reason: string };
const fail = (limit: SafetyLimit, reason: string): Outcome => ({ limit, reason });
const SLOT_NAME = { long: 'long run', short: 'short run', optional: 'optional session' };
const MAX_KM = 42;

/** A violation that the change introduced: a limit with more violations after than before. */
function introduced(before: PlanState, after: PlanState, runs: RunRecord[]): Outcome | null {
  const b = validate(before, runs);
  const a = validate(after, runs);
  const limits = new Set(a.map((v) => v.limit));
  for (const limit of limits) {
    const nb = b.filter((v) => v.limit === limit).length;
    const na = a.filter((v) => v.limit === limit);
    if (na.length > nb) return fail(limit, na[na.length - 1].message);
  }
  return null;
}

function editable(found: ReturnType<typeof findSession>, today: string): Outcome | null {
  if (!found) return fail('invalidTarget', "I can't find that session in the plan.");
  if (found.session.status !== 'planned') return fail('invalidTarget', `That session is already ${found.session.status}.`);
  if (found.session.date < today) return fail('invalidTarget', 'That session is in the past.');
  return null;
}

function moveSession(s: PlanState, a: Extract<PlanAction, { type: 'moveSession' }>, today: string): Outcome {
  const found = findSession(s, a.sessionId);
  const bad = editable(found, today);
  if (bad) return bad;
  const { week, session } = found!;
  if (!isISODate(a.toDate)) return fail('invalidTarget', 'That is not a valid date.');
  if (a.toDate < today) return fail('invalidTarget', 'That date is in the past.');
  if (a.toDate < week.startDate || a.toDate > weekEnd(week)) return fail('invalidTarget', 'A session can only move to another day in its own week.');
  if (a.toDate === session.date) return fail('invalidTarget', 'The session is already on that day.');
  if (session.slot !== 'optional') {
    const clash = s.weeks.some((w) =>
      w.sessions.some((x) => x.id !== session.id && x.slot !== 'optional' && x.date === a.toDate && (x.status === 'planned' || x.status === 'done')),
    );
    if (clash) return fail('consecutiveDays', 'There is already a run on that day.');
  }
  const from = session.date;
  session.movedFrom ??= from;
  session.date = a.toDate;
  if (session.movedFrom === a.toDate) delete session.movedFrom;
  return { summary: `Moved the ${SLOT_NAME[session.slot]} from ${formatDay(from)} to ${formatDay(a.toDate)}.` };
}

function skipSession(s: PlanState, a: Extract<PlanAction, { type: 'skipSession' }>): Outcome {
  const found = findSession(s, a.sessionId);
  if (!found) return fail('invalidTarget', "I can't find that session in the plan.");
  if (found.session.status !== 'planned') return fail('invalidTarget', `That session is already ${found.session.status}.`);
  found.session.status = 'skipped';
  return { summary: `Skipped the ${SLOT_NAME[found.session.slot]} on ${formatDay(found.session.date)}. Nothing is added elsewhere.` };
}

function repeatWeek(s: PlanState, a: Extract<PlanAction, { type: 'repeatWeek' }>, today: string): Outcome {
  const w = s.weeks[a.weekIndex];
  if (!Number.isInteger(a.weekIndex) || !w) return fail('invalidTarget', "That week isn't in the plan.");
  if (weekEnd(w) < today) return fail('invalidTarget', 'That week is already over.');
  s.weeks = spliceWeeks(s, a.weekIndex + 1, 0, [{ template: w.template, origin: 'repeat' }]);
  return { summary: `Plan week ${w.template.planWeek} repeats; every later week moves back one week.` };
}

function insertLighter(s: PlanState, a: Extract<PlanAction, { type: 'insertLighterWeek' }>, today: string): Outcome {
  const at = a.beforeWeekIndex;
  const target = s.weeks[at];
  if (!Number.isInteger(at) || !target) return fail('invalidTarget', "That week isn't in the plan.");
  if (target.startDate <= today) return fail('invalidTarget', 'A lighter week can only go before a week that has not started.');
  const base = (s.weeks[at - 1] ?? target).template;
  s.weeks = spliceWeeks(s, at, 0, [{ template: lighterWeekTemplate(base), origin: 'insertedLighter' }]);
  return { summary: `A lighter week is added before plan week ${target.template.planWeek}; later weeks move back one week.` };
}

function changeBonus(s: PlanState, found: { week: ScheduledWeek; session: ScheduledSession }, km: number): Outcome {
  const cap = Math.min(found.week.template.long.totalKm / 2, 4);
  if (found.week.template.planWeek < 5) return fail('bonusRunSize', 'A bonus run is possible from plan week 5.');
  if (km > cap + 1e-9) return fail('bonusRunSize', `A bonus run is at most half of that week's long run or 4 km: ${cap} km here.`);
  found.session.template = easyRun(km, false, 'veryEasy', 'bonus');
  return { summary: `The optional session on ${formatDay(found.session.date)} is now a ${km} km very easy bonus run.` };
}

function changeSession(s: PlanState, a: Extract<PlanAction, { type: 'changeSession' }>, today: string): Outcome {
  const found = findSession(s, a.sessionId);
  const bad = editable(found, today);
  if (bad) return bad;
  const { session } = found!;
  const hasKm = a.totalKm !== undefined;
  if (!hasKm && !a.makeEasy) return fail('invalidTarget', 'Nothing to change: give a new distance or ask for an easy run.');
  if (hasKm && !(Number.isFinite(a.totalKm) && a.totalKm! > 0 && a.totalKm! <= MAX_KM)) return fail('invalidTarget', 'That distance is not valid.');
  if (session.slot === 'optional') {
    if (a.makeEasy || !hasKm) return fail('invalidTarget', 'The optional session can only become a bonus run with a distance.');
    return changeBonus(s, found!, a.totalKm!);
  }
  const t = session.template;
  let next = a.makeEasy ? toEasy(t, hasKm ? a.totalKm : t.totalKm) : resized(t, a.totalKm!);
  if (!next) {
    return fail(
      'invalidTarget',
      a.makeEasy
        ? 'A benchmark or time trial cannot be made easy. Move or skip it instead.'
        : 'That session cannot be resized to that distance. Ask for an easy run instead.',
    );
  }
  session.template = next;
  return { summary: `The ${SLOT_NAME[session.slot]} on ${formatDay(session.date)} is now ${next.kind === 'easy' || next.kind === 'long' ? 'an easy' : 'a'} ${next.totalKm} km run.` };
}

function setRunWeekdays(s: PlanState, a: Extract<PlanAction, { type: 'setRunWeekdays' }>, today: string): Outcome {
  const ok = (d: number) => Number.isInteger(d) && d >= 0 && d <= 6;
  if (!ok(a.longDay) || !ok(a.shortDay) || a.longDay === a.shortDay) return fail('invalidTarget', 'Pick two different weekdays.');
  s.profile = { ...s.profile, longDay: a.longDay, shortDay: a.shortDay };
  for (const w of s.weeks) {
    if (weekEnd(w) < today) continue;
    for (const x of w.sessions) {
      if (x.status !== 'planned' || x.slot === 'optional') continue;
      const date = addDays(w.startDate, x.slot === 'long' ? a.longDay : a.shortDay);
      if (date < today) continue;
      x.date = date;
      delete x.movedFrom;
    }
  }
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return { summary: `Long run on ${names[a.longDay]}, short run on ${names[a.shortDay]} from now on.` };
}

function setGoalTime(s: PlanState, a: Extract<PlanAction, { type: 'setGoalTime' }>, today: string): Outcome {
  if (!Number.isFinite(a.targetSeconds) || a.targetSeconds < 1800 || a.targetSeconds > 7200) {
    return fail('invalidTarget', 'A 10 km goal time has to be between 30:00 and 2:00:00.');
  }
  s.goal = { ...s.goal, targetSeconds: Math.round(a.targetSeconds) };
  const mm = Math.floor(s.goal.targetSeconds / 60);
  const ss = String(s.goal.targetSeconds % 60).padStart(2, '0');
  if (!s.goalReached) return { summary: `The goal is now 10 km in ${mm}:${ss}.` };
  const first = s.weeks.findIndex((w) => w.startDate > today);
  const at = first < 0 ? s.weeks.length : first;
  const items = PLAN_TEMPLATE.slice(22).map((template) => ({ template, origin: 'authored' as const }));
  s.weeks = spliceWeeks(s, at, s.weeks.length - at, items);
  s.goalReached = false;
  lightenAfterFourBuilds(s, today); // the rebuilt weeks may follow a run of building weeks
  return { summary: `New goal: 10 km in ${mm}:${ss}. Phase 4 is rebuilt around the new goal pace.` };
}

function bringForward(s: PlanState, today: string, runs: RunRecord[]): Outcome {
  if (s.goalReached) return fail('invalidTarget', 'The goal is already reached.');
  if (runs.filter((r) => r.distanceM >= 10_000).length < 2) return fail('invalidTarget', 'The time trial can come forward once two runs of 10 km or more are done.');
  let latest = s.benchmarks[0];
  for (const b of s.benchmarks) if (!latest || b.date >= latest.date) latest = b;
  if (!latest || latest.predicted10kSeconds > s.goal.targetSeconds) return fail('invalidTarget', 'The latest benchmark has to predict the goal time or better first.');
  const lighter = s.weeks.findIndex((w) => w.template.lighter && weekEnd(w) >= today);
  const target = s.weeks[lighter + 1];
  if (lighter < 0 || !target) return fail('invalidTarget', 'There is no lighter week ahead to build the time trial around.');
  if (longOf(target).template.kind === 'timeTrial') return fail('invalidTarget', 'The time trial is already scheduled for that week.');
  const at = lighter + 1;
  s.weeks = spliceWeeks(s, at + 1, s.weeks.length - at - 1, []);
  const w = s.weeks[at];
  w.template = { ...w.template, milestone: 'goal', long: timeTrialRun(10), short: easyRun(w.template.short.totalKm, w.template.short.strides) };
  longOf(w).template = clone(w.template.long);
  shortOf(w).template = clone(w.template.short);
  return { summary: `The 10 km time trial moves to ${formatDay(longOf(w).date)}, the week after the next lighter week.` };
}

function apply(s: PlanState, action: PlanAction, today: string, runs: RunRecord[]): Outcome {
  switch (action.type) {
    case 'moveSession':
      return moveSession(s, action, today);
    case 'skipSession':
      return skipSession(s, action);
    case 'repeatWeek':
      return repeatWeek(s, action, today);
    case 'insertLighterWeek':
      return insertLighter(s, action, today);
    case 'changeSession':
      return changeSession(s, action, today);
    case 'setRunWeekdays':
      return setRunWeekdays(s, action, today);
    case 'setGoalTime':
      return setGoalTime(s, action, today);
    case 'bringTimeTrialForward':
      return bringForward(s, today, runs);
    default:
      return fail('invalidTarget', 'I do not know that change.');
  }
}

/** Validates first; on success pushes a PlanChange with a snapshot of the weeks and returns a one-line summary. */
export function applyAction(state: PlanState, action: PlanAction, today: string, runs: RunRecord[]): ChangeResult {
  const next = clone(state);
  const out = apply(next, action, today, runs);
  if ('limit' in out) return { ok: false, limit: out.limit, reason: out.reason };
  const broken = introduced(state, next, runs);
  if (broken && 'limit' in broken) return { ok: false, limit: broken.limit, reason: broken.reason };
  next.history.push({ at: dateToMs(today), action, summary: out.summary, before: clone(state.weeks) });
  return { ok: true, next, summary: out.summary };
}

/** Restores the weeks as they were before the latest change. */
export function undo(state: PlanState): PlanState {
  const last = state.history[state.history.length - 1];
  if (!last) return state;
  return { ...clone(state), weeks: clone(last.before), history: clone(state.history.slice(0, -1)) };
}

/** Free days in the session's week that are valid moves, in date order. */
export function moveOptions(state: PlanState, sessionId: string, today: string, runs: RunRecord[]): string[] {
  const found = findSession(state, sessionId);
  if (!found || found.session.status !== 'planned') return [];
  const out: string[] = [];
  for (let d = 0; d < 7; d++) {
    const toDate = addDays(found.week.startDate, d);
    if (toDate === found.session.date) continue;
    if (applyAction(state, { type: 'moveSession', sessionId, toDate }, today, runs).ok) out.push(toDate);
  }
  return out;
}

/**
 * No room left in the week: keep the key session and drop the other. The key session is the
 * long run, except in benchmark weeks, where it is the benchmark. Nothing is added elsewhere.
 */
export function dropForNoRoom(state: PlanState, sessionId: string, today: string, runs: RunRecord[]): ChangeResult {
  const found = findSession(state, sessionId);
  if (!found || found.session.slot === 'optional') return { ok: false, limit: 'invalidTarget', reason: "I can't find that session in the plan." };
  if (moveOptions(state, sessionId, today, runs).length > 0) {
    return { ok: false, limit: 'invalidTarget', reason: 'There is still a free day for that session this week.' };
  }
  const keySlot = found.week.template.short.kind === 'benchmark' ? 'short' : 'long';
  const drop = found.week.sessions.find((x) => x.slot !== 'optional' && x.slot !== keySlot);
  if (!drop || drop.status !== 'planned') return { ok: false, limit: 'invalidTarget', reason: 'There is no other session to drop.' };
  return applyAction(state, { type: 'skipSession', sessionId: drop.id }, today, runs);
}

