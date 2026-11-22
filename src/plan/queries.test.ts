/// <reference types="jest" />
import { createPlan } from './schedule';
import { weekOf, sessionsOn, nextSession } from './queries';
import { mkPlan, START } from './testkit';
import { addDays } from './dates';

test('createPlan lays out sessions on the chosen weekdays with stable ids', () => {
  const s = mkPlan();
  expect(s.weeks).toHaveLength(34);
  const w = s.weeks[4];
  expect(w.index).toBe(4);
  expect(w.startDate).toBe(addDays(START, 28));
  expect(w.origin).toBe('authored');
  expect(w.sessions.map((x) => [x.id, x.slot, x.date, x.status])).toEqual([
    ['w05-long', 'long', addDays(START, 28), 'planned'],
    ['w05-short', 'short', addDays(START, 32), 'planned'],
    ['w05-opt', 'optional', addDays(START, 30), 'planned'],
  ]);
  expect(w.sessions[2].template.kind).toBe('strength');
  const sat = createPlan({ startDate: START, profile: { feel: 'moderate', longDay: 6, shortDay: 3 }, goal: { distanceKm: 10, targetSeconds: 3600 } });
  expect(sat.weeks[0].sessions.map((x) => x.date)).toEqual([addDays(START, 6), addDays(START, 3), expect.any(String)]);
});

test('createPlan snaps a non-Sunday start to the next Sunday', () => {
  const s = createPlan({ startDate: '2026-11-24', profile: { feel: 'hard', longDay: 0, shortDay: 4 }, goal: { distanceKm: 10, targetSeconds: 3600 } });
  expect(s.startDate).toBe('2026-11-29');
});

test('weekOf, sessionsOn, nextSession', () => {
  const s = mkPlan();
  expect(weekOf(s, addDays(START, 6))!.index).toBe(0);
  expect(weekOf(s, addDays(START, 7))!.index).toBe(1);
  expect(weekOf(s, '2026-11-21')).toBeNull();
  expect(sessionsOn(s, addDays(START, 4)).map((x) => x.id)).toEqual(['w01-short']);
  expect(sessionsOn(s, addDays(START, 1))).toEqual([]);
  expect(nextSession(s, START)!.id).toBe('w01-long');
  expect(nextSession(s, addDays(START, 1))!.id).toBe('w01-short');
  expect(nextSession(s, addDays(START, 5))!.id).toBe('w02-long');
  expect(nextSession({ ...s, pain: { ...s.pain, stopped: true } }, START)).toBeNull();
});
