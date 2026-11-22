/** Small calendar helpers on "YYYY-MM-DD" strings. No time zones: all maths in UTC. */

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toUtc(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function isValidDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = toUtc(s);
  return d.toISOString().slice(0, 10) === s;
}

export function addDays(date: string, n: number): string {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(date: string): number {
  return toUtc(date).getUTCDay();
}

export function dayOfMonth(date: string): number {
  return toUtc(date).getUTCDate();
}

export function monthIndex(date: string): number {
  return toUtc(date).getUTCMonth();
}

export function fmtPace(secPerKm: number): string {
  const total = Math.round(secPerKm);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function fmtKm(km: number): string {
  return String(Number(km.toFixed(1)));
}
