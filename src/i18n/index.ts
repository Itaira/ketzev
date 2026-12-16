import type { Lang, PaceRange, PaceZones, Segment, SessionTemplate, Zone } from '@/domain/types';

import { en, he, type StringKey } from './strings';

const tables: Record<Lang, Record<StringKey, string>> = { en, he };

export type T = (key: StringKey, params?: Record<string, string | number>) => string;

export function makeT(lang: Lang): T {
  const table = tables[lang];
  return (key, params) => {
    let out: string = table[key] ?? en[key] ?? key;
    if (params) for (const [k, v] of Object.entries(params)) out = out.replaceAll(`{${k}}`, String(v));
    return out;
  };
}

// ───────── Numbers. Always digits, always left to right. ─────────

/** 427 → "7:07" */
export function fmtPace(secPerKm: number | null | undefined): string {
  if (!secPerKm || !isFinite(secPerKm) || secPerKm <= 0) return '–:––';
  const s = Math.round(secPerKm);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function fmtPaceRange(r: PaceRange): string {
  return `${fmtPace(r.fast)}–${fmtPace(r.slow)}`;
}

/** 1720 → "28:40", 3725 → "1:02:05" */
export function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/**
 * Keeps a figure with its unit reading left to right when it sits inside Hebrew
 * text ("0.89 km", "7:07–7:45 /km"). Without this the pieces reorder.
 */
export function ltr(text: string): string {
  return `\u2066${text}\u2069`;
}

/** Stops a number range such as 20–25 from breaking across two lines. */
export function keepRanges(text: string): string {
  return text.replace(/(\d)\s?[–-]\s?(\d)/g, '$1\u2060–\u2060$2');
}

/** A goal time in minutes: 3600 → "60:00" */
export function fmtGoal(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Capitalises the first letter, for a line that stands as a heading. */
export function cap(text: string): string {
  return text.length > 0 ? text[0].toUpperCase() + text.slice(1) : text;
}

/** 4 → "4", 4.5 → "4.5" */
export function fmtKm(km: number): string {
  return Number.isInteger(km) ? String(km) : km.toFixed(1);
}

/** Metres to a live distance figure: 4123 → "4.12" */
export function fmtDistance(m: number): string {
  return (Math.max(0, m) / 1000).toFixed(2);
}

/** 400 → "400 m", 1500 → "1.5 km" */
export function fmtMetres(m: number, t: T): string {
  return m >= 1000 ? `${fmtKm(m / 1000)} ${t('km')}` : `${Math.round(m)} m`;
}

// ───────── Dates. Local calendar dates as "YYYY-MM-DD". ─────────

export function parseDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

const locale = (lang: Lang) => (lang === 'he' ? 'he-IL' : 'en-GB');

/** "Thu 26 Nov" */
export function fmtDate(date: string, lang: Lang): string {
  return parseDate(date).toLocaleDateString(locale(lang), { weekday: 'short', day: 'numeric', month: 'short' });
}

/** "18 Jul" */
export function fmtDayMonth(date: string, lang: Lang): string {
  return parseDate(date).toLocaleDateString(locale(lang), { day: 'numeric', month: 'short' });
}

/** One-letter or short weekday for the week strip. */
export function fmtWeekday(date: string, lang: Lang, width: 'narrow' | 'short' | 'long' = 'narrow'): string {
  return parseDate(date).toLocaleDateString(locale(lang), { weekday: width });
}

// ───────── Sessions in words ─────────

export function zoneRange(zone: Zone, zones: PaceZones): PaceRange | null {
  switch (zone) {
    case 'easy':
      return zones.easy;
    case 'veryEasy':
      return { fast: zones.easy.slow, slow: Math.round(zones.easy.slow * 1.06) };
    case 'steady':
      return zones.steady;
    case 'tempo':
      return zones.tempo;
    case 'goal':
      return zones.goal;
    case 'fiveK':
      return zones.fiveK;
    default:
      return null;
  }
}

export interface SessionWords {
  /** "easy long run", "3 × 1 km tempo" */
  name: string;
  /** Extra lines for the detail screen. */
  lines: string[];
  /** The pace range that matters most for this session, or null. */
  pace: PaceRange | null;
  /** The zone that pace belongs to. */
  zone: Zone;
}

export function describeSession(s: SessionTemplate, zones: PaceZones, t: T): SessionWords {
  const lines: string[] = [];
  let name: string;
  let zone: Zone = 'easy';

  switch (s.kind) {
    case 'quality': {
      const r = s.reps;
      if (r) {
        zone = r.zone;
        name = t('repsLine', { count: r.count, dist: fmtMetres(r.distanceM, t), zone: t(`zone_${r.zone}` as StringKey) });
        lines.push(t('warmupLine'), t('jogLine', { dist: fmtMetres(r.jogM, t) }));
      } else {
        name = t('quality');
      }
      break;
    }
    case 'benchmark':
      zone = 'timed';
      name = `${t('benchmark')}: ${t('timedLine', { km: fmtKm(s.timedKm ?? 0) })}`;
      lines.push(t('warmupLine'), t('pace_benchmark'));
      break;
    case 'timeTrial':
      zone = 'goal';
      name = t('timeTrial');
      // Open a touch slower than goal pace, then settle into it: an even or negative split.
      lines.push(t('pace_timeTrial', { open: `${fmtPace(zones.goal.slow)}–${fmtPace(zones.goal.slow + 2)}`, settle: fmtPaceRange(zones.goal) }));
      break;
    case 'strength':
      name = t('strength');
      lines.push(t('strengthBody'));
      break;
    case 'bonus':
      zone = 'veryEasy';
      name = t('bonus');
      break;
    case 'long':
      name = t('long');
      if (s.fastFinish) {
        lines.push(t('finishLine', { km: fmtKm(s.fastFinish.distanceM / 1000), zone: t(`zone_${s.fastFinish.zone}` as StringKey) }));
      }
      break;
    default: {
      const veryEasy = s.segments.some((seg) => seg.zone === 'veryEasy');
      zone = veryEasy ? 'veryEasy' : 'easy';
      name = t(veryEasy ? 'veryEasy' : 'easy');
    }
  }
  if (s.strides) lines.push(t('stridesBody'));
  // Strength has no pace.
  return { name, lines, pace: s.kind === 'strength' ? null : zoneRange(zone, zones), zone };
}

/** What to say or show for one segment of a guided run. */
export function describeSegment(seg: Segment, t: T): string {
  return t(`zone_${seg.zone}` as StringKey);
}

export { en, he, type StringKey };
