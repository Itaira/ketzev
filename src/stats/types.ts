export interface WeeklyDistance {
  start: string;
  doneKm: number;
  plannedKm: number | null;
  isCurrent: boolean;
}

export interface SkylineWeek {
  index: number;
  startDate: string;
  phase: number;
  lighter: boolean;
  plannedKm: number;
  longKm: number;
  doneKm: number;
  state: 'past' | 'current' | 'future';
  milestone?: 'first5k' | 'first10k' | 'goal';
}

export interface Rec {
  value: number;
  date: string;
  runId: string;
}

export interface PersonalRecords {
  longestRun: Rec | null;
  longestDuration: Rec | null;
  fastestKm: Rec | null;
  best3k: Rec | null;
  best5k: Rec | null;
  best10k: Rec | null;
}

export interface PacePoint {
  date: string;
  runId: string;
  secPerKm: number;
  km: number;
}

export type GridState = 'done' | 'planned' | 'missed' | 'skipped' | 'optionalDone' | 'rest' | 'future';

export interface GridDay {
  date: string;
  state: GridState;
}

export interface WeekSummary {
  plannedKm: number;
  doneKm: number;
  sessionsPlanned: number;
  sessionsDone: number;
  complete: boolean;
}

export interface Totals {
  runs: number;
  km: number;
  seconds: number;
}

export interface LongRunPoint {
  index: number;
  plannedKm: number;
  doneKm: number | null;
}

export interface Achievement {
  id: string;
  group: 'distance' | 'consistency' | 'volume' | 'speed';
  target: number;
  /** 0..1 */
  progress: number;
  earnedOn: string | null;
}
