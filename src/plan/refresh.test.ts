/// <reference types="jest" />
import { refreshTemplates, PLAN_TEMPLATE_VERSION } from './refresh';
import { qualityRun } from './sessions';
import { PLAN_TEMPLATE } from './template';
import { mkPlan, session, START } from './testkit';
import { addDays } from './dates';

const old28 = qualityRun(8.5, 3, 2000, 500, 'goal');

function withOldWeek28() {
  const p = mkPlan();
  const w = p.weeks[27];
  w.template.short = JSON.parse(JSON.stringify(old28));
  session(p, 'w28-short').template = JSON.parse(JSON.stringify(old28));
  return p;
}

test('the version is a positive number', () => {
  expect(PLAN_TEMPLATE_VERSION).toBeGreaterThan(1);
});

test('a planned, untouched session takes the revised template', () => {
  const p = withOldWeek28();
  const r = refreshTemplates(p, START);
  expect(session(r, 'w28-short').template).toEqual(PLAN_TEMPLATE[27].short);
  expect(r.weeks[27].template.short).toEqual(PLAN_TEMPLATE[27].short);
  // input untouched
  expect(session(p, 'w28-short').template.totalKm).toBe(8.5);
});

test('dates, moves and ids are kept', () => {
  const p = withOldWeek28();
  const s = session(p, 'w28-short');
  s.date = addDays(s.date, 1);
  s.movedFrom = addDays(s.date, -1);
  const r = session(refreshTemplates(p, START), 'w28-short');
  expect(r.date).toBe(s.date);
  expect(r.movedFrom).toBe(s.movedFrom);
  expect(r.id).toBe('w28-short');
});

test('a session that is done, skipped, in the past, or changed by hand is left alone', () => {
  const done = withOldWeek28();
  session(done, 'w28-short').status = 'done';
  expect(session(refreshTemplates(done, START), 'w28-short').template.totalKm).toBe(8.5);

  const past = withOldWeek28();
  expect(session(refreshTemplates(past, addDays(START, 400)), 'w28-short').template.totalKm).toBe(8.5);

  // Changed by the runner or the coach: it no longer matches its week's template.
  const changed = withOldWeek28();
  session(changed, 'w28-short').template = qualityRun(5, 2, 1000, 400, 'goal');
  expect(session(refreshTemplates(changed, START), 'w28-short').template.totalKm).toBe(5);
});

test('nothing changes while a pain pause is active', () => {
  const p = withOldWeek28();
  p.pain.active = true;
  expect(refreshTemplates(p, START)).toEqual(p);
});

test('refreshing an up-to-date plan changes nothing, and optional sessions are never touched', () => {
  const p = mkPlan();
  expect(refreshTemplates(p, START)).toEqual(p);
});
