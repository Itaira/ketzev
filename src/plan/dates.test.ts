/// <reference types="jest" />
import { addDays, dayOfWeek, diffDays, toISODate, isISODate, weekStartOf } from './dates';

test('addDays crosses months, years and leap days without drift', () => {
  expect(addDays('2026-11-22', 7)).toBe('2026-11-29');
  expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(addDays('2026-03-29', 1)).toBe('2026-03-30'); // DST change dates in many zones
  expect(addDays('2026-10-25', 1)).toBe('2026-10-26');
  expect(addDays('2026-11-22', -22)).toBe('2026-10-31');
});

test('dayOfWeek, diffDays, weekStartOf', () => {
  expect(dayOfWeek('2026-11-22')).toBe(0);
  expect(dayOfWeek('2026-11-26')).toBe(4);
  expect(diffDays('2026-11-29', '2026-11-22')).toBe(7);
  expect(weekStartOf('2026-11-28')).toBe('2026-11-22');
});

test('toISODate uses local parts', () => {
  expect(toISODate(new Date(2026, 10, 22, 23, 50))).toBe('2026-11-22');
  expect(toISODate(new Date(2026, 0, 5, 0, 5))).toBe('2026-01-05');
});

test('isISODate', () => {
  expect(isISODate('2026-11-22')).toBe(true);
  expect(isISODate('2026-13-22')).toBe(false);
  expect(isISODate('nope')).toBe(false);
});
