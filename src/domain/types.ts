/**
 * Shared domain types. This file is the contract between the plan engine, the run
 * recorder, the fuel rules, the coach and the screens. Values and rules come from
 * docs/superpowers/specs/2026-11-22-trainer-app-design.md (section 4 for the plan).
 */

export type Lang = 'en' | 'he';

/** Onboarding answer to "How does your 2 km at 6:00/km feel?" */
export type Feel = 'hard' | 'moderate' | 'comfortable';

export interface Profile {
  heightCm: number;
  weightKg: number;
  feel: Feel;
  /** Weekdays, 0 = Sunday … 6 = Saturday. Defaults: long 0 (Sunday), short 4 (Thursday). */
  longDay: number;
  shortDay: number;
  /** Usual start time, 24h "HH:MM". Default "19:00". */
  startTime: string;
  foodPrefs: FoodTag[];
  allergies: string;
  /** Height and weight reach the coach only when true. Default false. */
  shareBodyWithCoach: boolean;
  lang: Lang | 'system';
}

export interface Goal {
  distanceKm: number; // 10
  targetSeconds: number; // 3600 means "under 60:00"
}

// ───────────────────────── Paces ─────────────────────────

export type Zone = 'easy' | 'steady' | 'tempo' | 'goal' | 'fiveK' | 'timed' | 'veryEasy';

/** A pace range in seconds per km. `fast` is the smaller number. */
export interface PaceRange {
  fast: number;
  slow: number;
}

export interface PaceZones {
  /** Predicted 10 km time in seconds that these zones were derived from. */
  predicted10kSeconds: number;
  easy: PaceRange;
  steady: PaceRange;
  tempo: PaceRange;
  goal: PaceRange;
  fiveK: PaceRange;
}

// ───────────────────────── Plan ─────────────────────────

export type SegmentKind = 'warmup' | 'easy' | 'rep' | 'jog' | 'cooldown' | 'timed' | 'finish';

/** One stretch of a session. Distances are metres. */
export interface Segment {
  kind: SegmentKind;
  zone: Zone;
  distanceM: number;
}

export type SessionKind =
  | 'long'
  | 'easy'
  | 'quality'
  | 'benchmark'
  | 'timeTrial'
  | 'strength'
  | 'bonus';

export interface SessionTemplate {
  kind: SessionKind;
  /** Total distance in km. 0 for strength. */
  totalKm: number;
  /** Ordered segments whose distances add up to totalKm × 1000. Empty for strength. */
  segments: Segment[];
  /** 4 × 20 s strides after the run. Does not make a session "quality". */
  strides: boolean;
  /** For quality sessions: repeat count, repeat distance and jog distance, for display. */
  reps?: { count: number; distanceM: number; jogM: number; zone: Zone };
  /** For long runs with a faster finish (Phase 4 only). */
  fastFinish?: { distanceM: number; zone: Zone };
  /** For benchmark and time-trial sessions: the timed distance in km. */
  timedKm?: number;
}

export type Phase = 1 | 2 | 3 | 4 | 5; // 5 = maintenance after the goal
export type Block = 'A' | 'B' | 'final' | 'maintenance';

export interface WeekTemplate {
  /** 1-based plan week in the authored plan (1–34), or a synthetic number for inserted blocks. */
  planWeek: number;
  phase: Phase;
  block?: Block;
  lighter: boolean;
  taper?: boolean;
  long: SessionTemplate;
  short: SessionTemplate;
  /** Milestone reached by completing this week's long session. */
  milestone?: 'first5k' | 'first10k' | 'goal';
}

export type SessionSlot = 'long' | 'short' | 'optional';
export type SessionStatus = 'planned' | 'done' | 'skipped' | 'missed';

export interface ScheduledSession {
  /** Stable id, e.g. "w05-long". Unique within a plan, including repeated weeks. */
  id: string;
  slot: SessionSlot;
  /** Local calendar date "YYYY-MM-DD". */
  date: string;
  template: SessionTemplate;
  status: SessionStatus;
  /** Set when the session was moved; the date it was originally planned for. */
  movedFrom?: string;
  runId?: string;
}

export interface ScheduledWeek {
  /** 0-based position on the calendar since the plan started. */
  index: number;
  /** The Sunday that starts this week, "YYYY-MM-DD". */
  startDate: string;
  template: WeekTemplate;
  /** Why this week exists if it is not a plain authored week. */
  origin: 'authored' | 'repeat' | 'stepBack' | 'insertedLighter' | 'extensionB' | 'maintenance';
  sessions: ScheduledSession[];
}

export interface Benchmark {
  date: string;
  distanceKm: number;
  seconds: number;
  predicted10kSeconds: number;
  runId?: string;
}

export interface PainState {
  active: boolean;
  /** Consecutive pain-free runs logged since the pause began. */
  painFreeRuns: number;
  /** True after a second pain report during a pause: runs stop until manual resume. */
  stopped: boolean;
  pausedWeekIndex?: number;
}

export interface PlanChange {
  at: number; // ms epoch
  action: PlanAction | { type: 'engine'; reason: EngineReason };
  summary: string;
  /** Snapshot before the change, for one-step undo. */
  before: ScheduledWeek[];
}

export type EngineReason =
  | 'longRunMissed'
  | 'stepBackTwo'
  | 'stepBackLong'
  | 'effortRepeat'
  | 'forcedLighter'
  | 'painPause'
  | 'painResume'
  | 'extensionBlock'
  | 'benchmarkMoved'
  | 'maintenance';

export interface PlanState {
  /** The Sunday of week 1, "YYYY-MM-DD". */
  startDate: string;
  profile: Pick<Profile, 'feel' | 'longDay' | 'shortDay'>;
  goal: Goal;
  weeks: ScheduledWeek[];
  benchmarks: Benchmark[];
  pain: PainState;
  /** Pace slow-down multiplier after a long break (1 or 1.05), cleared by the next benchmark. */
  paceMultiplier: number;
  goalReached: boolean;
  history: PlanChange[];
}

/** Changes a person or the coach can ask for. The engine validates every one. */
export type PlanAction =
  | { type: 'moveSession'; sessionId: string; toDate: string }
  | { type: 'skipSession'; sessionId: string }
  | { type: 'repeatWeek'; weekIndex: number }
  | { type: 'insertLighterWeek'; beforeWeekIndex: number }
  | { type: 'changeSession'; sessionId: string; totalKm?: number; makeEasy?: boolean }
  | { type: 'setRunWeekdays'; longDay: number; shortDay: number }
  | { type: 'setGoalTime'; targetSeconds: number }
  | { type: 'bringTimeTrialForward' };

export type SafetyLimit =
  | 'longRunStep' // > longest run of the previous four weeks + 1 km, or > 12 km
  | 'consecutiveDays'
  | 'oneQualityPerWeek'
  | 'fourBuildingWeeks'
  | 'bonusRunSize'
  | 'invalidTarget'; // unknown session, date in the past, date outside its week, etc.

export type ChangeResult =
  | { ok: true; next: PlanState; summary: string }
  | { ok: false; limit: SafetyLimit; reason: string };

export interface Projection {
  /** Date of the long run that is the first 10 km, or null once reached. */
  first10kDate: string | null;
  /** Date of the 10 km time trial, or null once the goal is reached. */
  goalDate: string | null;
  totalWeeks: number;
  /** null until there is a benchmark. */
  track: 'ahead' | 'onTrack' | 'behind' | null;
  /** Longest run completed so far in km (starts at 2). */
  longestKm: number;
}

// ───────────────────────── Runs ─────────────────────────

export interface RunPoint {
  t: number; // ms epoch
  lat: number;
  lon: number;
  /** Horizontal accuracy in metres. */
  acc: number;
  /** Altitude above sea level in metres, when the phone reported one. */
  alt?: number;
}

export interface Split {
  km: number; // 1, 2, 3 …
  seconds: number;
  /** Present on the last split when it is shorter than 1 km. */
  partialM?: number;
}

export interface RunRecord {
  id: string;
  startedAt: number;
  endedAt: number;
  date: string; // local "YYYY-MM-DD" of startedAt
  sessionId?: string;
  kind: SessionKind | 'free';
  distanceM: number;
  movingSeconds: number;
  avgPaceSecPerKm: number;
  splits: Split[];
  /** For benchmark and time-trial runs: the timed part only. */
  timed?: { distanceKm: number; seconds: number };
  /** Metres climbed and descended, smoothed. Absent when no altitude was recorded. */
  ascentM?: number;
  descentM?: number;
  effort?: number; // 1–10
  pain?: boolean;
  note?: string;
  /** True for a run marked done by hand, without GPS. */
  manual?: boolean;
}

export type Cue =
  | { type: 'km'; km: number; splitSeconds: number }
  | { type: 'segment'; index: number; segment: Segment; of: number }
  | { type: 'easeOff' }
  | { type: 'sessionDone' };

export type RecorderStatus = 'idle' | 'running' | 'paused' | 'finished';

export interface RecorderState {
  status: RecorderStatus;
  startedAt: number;
  endedAt: number;
  distanceM: number;
  movingMs: number;
  /** Smoothed current pace, seconds per km, or null when there is not enough movement. */
  currentPaceSecPerKm: number | null;
  splits: Split[];
  /** Accepted points, in order. */
  points: RunPoint[];
  segments: Segment[];
  segmentIndex: number;
  /** Metres covered inside the current segment. */
  segmentDistanceM: number;
  /** Distance and moving time of the 'timed' segment, when the session has one. */
  timedDistanceM: number;
  timedMs: number;
  autoPaused: boolean;
  /** Cues produced by the latest event. The caller speaks them and they are replaced on the next event. */
  cues: Cue[];
  /** Easy pace range, when the "ease off" cue is active (Phase 1 easy runs). */
  easeOffFasterThan?: number;
}

export type RecorderEvent =
  | { type: 'start'; t: number; segments: Segment[]; easeOffFasterThan?: number }
  | { type: 'point'; point: RunPoint }
  | { type: 'tick'; t: number }
  | { type: 'pause'; t: number }
  | { type: 'resume'; t: number }
  | { type: 'finish'; t: number };

// ───────────────────────── Fuel ─────────────────────────

export type FoodTag = 'vegetarian' | 'vegan' | 'dairyFree' | 'glutenFree';
export type RecipeSlot = 'preRun' | 'recovery' | 'breakfast' | 'restDay' | 'quick';
export type Localized<T> = { en: T; he: T };

export interface Recipe {
  id: string;
  slot: RecipeSlot;
  /** Tags the recipe satisfies. */
  tags: FoodTag[];
  minutes: number;
  title: Localized<string>;
  why: Localized<string>;
  ingredients: Localized<string[]>;
  steps: Localized<string[]>;
  /** True for recipes saved from the coach. */
  fromCoach?: boolean;
}

export interface FuelAdvice {
  /** One short line for the Plan screen's session block, e.g. "Eat: banana or toast, by 18:00". */
  short: string;
  title: string;
  lines: string[];
  /** Recipe slots worth showing today, most relevant first. */
  slots: RecipeSlot[];
}

// ───────────────────────── Coach ─────────────────────────

export type CoachAction = PlanAction | { type: 'saveRecipe'; recipe: Recipe };

export interface Proposal {
  id: string;
  action: CoachAction;
  status: 'pending' | 'applied' | 'dismissed' | 'blocked';
  /** One line describing the change, in the chat language. */
  summary: string;
  blockedReason?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'coach';
  text: string;
  proposals?: Proposal[];
  at: number;
  error?: boolean;
}

export type CoachEvent =
  | { type: 'text'; delta: string }
  | { type: 'action'; action: CoachAction; summary: string }
  | { type: 'error'; message: string }
  | { type: 'done' };
