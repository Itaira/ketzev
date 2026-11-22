/**
 * Calendar maths on "YYYY-MM-DD" strings. Everything goes through UTC so that time zones
 * and daylight-saving changes cannot shift a date.
 */

const pad = (n: number) => String(n).padStart(2, '0');

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number);
  return [y, m, d];
}

function utcMs(date: string): number {
  const [y, m, d] = parts(date);
  return Date.UTC(y, m - 1, d);
}

function fromUtc(ms: number): string {
  const t = new Date(ms);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export function addDays(date: string, n: number): string {
  return fromUtc(utcMs(date) + n * 86_400_000);
}

/** The local calendar date of a Date. */
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 0 = Sunday … 6 = Saturday. */
export function dayOfWeek(date: string): number {
  return new Date(utcMs(date)).getUTCDay();
}

/** Whole days from b to a (a − b). */
export function diffDays(a: string, b: string): number {
  return Math.round((utcMs(a) - utcMs(b)) / 86_400_000);
}

export function isISODate(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && fromUtc(utcMs(s)) === s;
}

/** The Sunday on or before `date`. */
export function weekStartOf(date: string): string {
  return addDays(date, -dayOfWeek(date));
}

/** A stable millisecond stamp for a date (noon UTC), used for history entries. */
export function dateToMs(date: string): number {
  return utcMs(date) + 12 * 3_600_000;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Fri 27 Nov" */
export function formatDay(date: string): string {
  const [, m, d] = parts(date);
  return `${DAYS[dayOfWeek(date)]} ${d} ${MONTHS[m - 1]}`;
}
