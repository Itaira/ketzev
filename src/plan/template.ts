import type { SessionTemplate, WeekTemplate, Zone } from '@/domain/types';
import { benchmarkRun, easyRun, longRun, qualityRun, STRENGTH as STRENGTH_SESSION, timeTrialRun } from './sessions';

/** The optional Tuesday session: 15 minutes at home, two rounds. */
export const STRENGTH: SessionTemplate = STRENGTH_SESSION;

const L = longRun;
const E = (km: number, strides = false) => easyRun(km, strides);
const Q = qualityRun;
const B = benchmarkRun;
const fin = (km: number, finishKm: number, zone: Zone) => longRun(km, { km: finishKm, zone });

/**
 * [plan week, Sunday long run, Thursday session], straight from the spec tables.
 *
 * Second revision (see the spec, section 4, "What changed in the review"):
 * strides start in week 3; tempo recoveries shorten as the weeks go on, the way
 * cruise intervals are run; each Phase 4 block has two goal-pace sessions and
 * one 5K-pace session; a faster-finish long run is never paired with the
 * block's biggest session; the taper cuts deeper while keeping its intensity.
 */
const ROWS: [number, SessionTemplate, SessionTemplate][] = [
  // Phase 1: Foundation
  [1, L(2.5), E(2)],
  [2, L(3), E(2.5)],
  [3, L(3.5), E(2.5, true)],
  [4, L(3), E(2)],
  [5, L(4), E(3, true)],
  [6, L(4.5), E(3, true)],
  [7, L(5), E(3, true)],
  [8, L(2.5), B(4, 3)],
  // Phase 2: Build
  [9, L(5.5), E(3.5, true)],
  [10, L(6), Q(4, 2, 1000, 400, 'steady')],
  [11, L(6.5), Q(4.5, 3, 800, 300, 'steady')],
  [12, L(5), E(3, true)],
  [13, L(7), Q(4.5, 2, 1000, 400, 'tempo')],
  [14, L(7.5), Q(5.5, 3, 1000, 300, 'tempo')],
  [15, L(8), Q(5, 2, 1500, 400, 'tempo')],
  [16, L(5), B(6, 5)],
  // Phase 3: Reach 10
  [17, L(8.5), Q(5, 3, 1000, 200, 'tempo')],
  [18, L(9), Q(6, 2, 2000, 400, 'tempo')],
  [19, L(9.5), Q(6.5, 4, 1000, 200, 'tempo')],
  [20, L(7), E(4, true)],
  [21, L(10), E(4)],
  [22, L(6), B(6, 5)],
  // Phase 4, Block A: goal pace, goal pace, 5K pace
  [23, L(9), Q(6, 3, 1000, 300, 'goal')],
  [24, L(10), Q(6.5, 4, 1000, 300, 'goal')],
  [25, fin(10, 2, 'steady'), Q(6, 5, 600, 400, 'fiveK')],
  [26, L(7), E(5, true)],
  // Block B
  [27, L(11), Q(7.5, 5, 1000, 300, 'goal')],
  [28, fin(10, 3, 'steady'), Q(7, 6, 600, 400, 'fiveK')],
  [29, L(11), Q(8.5, 3, 2000, 500, 'goal')],
  [30, L(8), B(6, 5)],
  // Final block: biggest goal-pace session, then sharpen, then taper
  [31, L(12), Q(8.5, 2, 3000, 800, 'goal')],
  [32, fin(10, 3, 'goal'), Q(6, 5, 600, 400, 'fiveK')],
  [33, easyRun(7, true, 'easy', 'long'), Q(4.5, 2, 1000, 400, 'goal')],
  [34, timeTrialRun(10), easyRun(3, false, 'veryEasy')],
];

const LIGHTER = new Set([4, 8, 12, 16, 20, 22, 26, 30]);
const MILESTONES: Record<number, WeekTemplate['milestone']> = { 7: 'first5k', 21: 'first10k', 34: 'goal' };

function phaseOf(week: number): WeekTemplate['phase'] {
  return week <= 8 ? 1 : week <= 16 ? 2 : week <= 22 ? 3 : 4;
}

function blockOf(week: number): WeekTemplate['block'] {
  if (week < 23) return undefined;
  return week <= 26 ? 'A' : week <= 30 ? 'B' : 'final';
}

function build([planWeek, long, short]: (typeof ROWS)[number]): WeekTemplate {
  const t: WeekTemplate = { planWeek, phase: phaseOf(planWeek), lighter: LIGHTER.has(planWeek), long, short };
  const block = blockOf(planWeek);
  if (block) t.block = block;
  if (planWeek === 33) t.taper = true;
  if (MILESTONES[planWeek]) t.milestone = MILESTONES[planWeek];
  return t;
}

/** The 34 authored weeks, exactly as in the spec tables. */
export const PLAN_TEMPLATE: WeekTemplate[] = ROWS.map(build);

/** Weeks 27–30, the pattern for extensions. */
export const BLOCK_B: WeekTemplate[] = PLAN_TEMPLATE.slice(26, 30).map((w) => ({ ...w, block: 'B' as const }));

/** Long runs 8, 9, 10, 7; Thursday rotating tempo, goal pace, 5K pace, easy. */
export const MAINTENANCE: WeekTemplate[] = [
  [35, L(8), Q(5.5, 3, 1000, 400, 'tempo')],
  [36, L(9), Q(6, 3, 1000, 400, 'goal')],
  [37, L(10), Q(6, 4, 800, 400, 'fiveK')],
  [38, L(7), E(4)],
].map(([planWeek, long, short]) => ({
  planWeek: planWeek as number,
  phase: 5 as const,
  block: 'maintenance' as const,
  lighter: planWeek === 38,
  long: long as SessionTemplate,
  short: short as SessionTemplate,
}));
