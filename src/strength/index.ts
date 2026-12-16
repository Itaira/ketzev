export type ExerciseId = 'squats' | 'reverseLunges' | 'calfRaises' | 'gluteBridges' | 'plank';

export interface Exercise {
  id: ExerciseId;
  reps?: number;
  perSide?: boolean;
  holdSeconds?: number;
  workSeconds: number;
}

export const ROUTINE: {
  rounds: 2;
  exercises: Exercise[];
  restSeconds: 30;
  roundRestSeconds: 60;
  prepareSeconds: 5;
} = {
  rounds: 2,
  exercises: [
    { id: 'squats', reps: 12, workSeconds: 45 },
    { id: 'reverseLunges', reps: 8, perSide: true, workSeconds: 60 },
    { id: 'calfRaises', reps: 15, workSeconds: 40 },
    { id: 'gluteBridges', reps: 12, workSeconds: 45 },
    { id: 'plank', holdSeconds: 30, workSeconds: 30 },
  ],
  restSeconds: 30,
  roundRestSeconds: 60,
  prepareSeconds: 5,
};

export type StrengthPhase = 'idle' | 'prepare' | 'work' | 'rest' | 'roundRest' | 'done';

export type StrengthCue =
  | { type: 'start'; exerciseIndex: number; round: number }
  | { type: 'rest'; nextExerciseIndex: number }
  | { type: 'countdown'; seconds: 3 | 2 | 1 }
  | { type: 'done' };

export interface StrengthState {
  phase: StrengthPhase;
  /** 1-based. */
  round: number;
  exerciseIndex: number;
  remainingMs: number;
  phaseTotalMs: number;
  elapsedMs: number;
  paused: boolean;
  /** Cues produced by the latest event only. */
  cues: StrengthCue[];
}

export type StrengthEvent =
  | { type: 'begin' }
  | { type: 'tick'; dtMs: number }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'skip' }
  | { type: 'back' }
  | { type: 'reset' };

const LAST = ROUTINE.exercises.length - 1;

export function initialStrength(): StrengthState {
  return {
    phase: 'idle',
    round: 1,
    exerciseIndex: 0,
    remainingMs: 0,
    phaseTotalMs: 0,
    elapsedMs: 0,
    paused: false,
    cues: [],
  };
}

export function totalSeconds(): number {
  const work = ROUTINE.exercises.reduce((a, e) => a + e.workSeconds, 0);
  const rests = LAST * ROUTINE.restSeconds;
  return (
    ROUTINE.prepareSeconds +
    ROUTINE.rounds * (work + rests) +
    (ROUTINE.rounds - 1) * ROUTINE.roundRestSeconds
  );
}

/** Enters a phase with its full duration, adding the cue that entering produces. */
function enter(
  s: StrengthState,
  phase: StrengthPhase,
  round: number,
  exerciseIndex: number,
  cues: StrengthCue[],
): StrengthState {
  let ms = 0;
  if (phase === 'prepare') ms = ROUTINE.prepareSeconds * 1000;
  else if (phase === 'work') ms = ROUTINE.exercises[exerciseIndex].workSeconds * 1000;
  else if (phase === 'rest') ms = ROUTINE.restSeconds * 1000;
  else if (phase === 'roundRest') ms = ROUTINE.roundRestSeconds * 1000;
  if (phase === 'work') cues.push({ type: 'start', exerciseIndex, round });
  else if (phase === 'rest') cues.push({ type: 'rest', nextExerciseIndex: exerciseIndex + 1 });
  else if (phase === 'roundRest') cues.push({ type: 'rest', nextExerciseIndex: 0 });
  else if (phase === 'done') cues.push({ type: 'done' });
  return { ...s, phase, round, exerciseIndex, remainingMs: ms, phaseTotalMs: ms };
}

/** The phase that follows the current one. */
function advancePhase(s: StrengthState, cues: StrengthCue[]): StrengthState {
  switch (s.phase) {
    case 'prepare':
      return enter(s, 'work', 1, 0, cues);
    case 'work':
      if (s.exerciseIndex < LAST) return enter(s, 'rest', s.round, s.exerciseIndex, cues);
      if (s.round < ROUTINE.rounds) return enter(s, 'roundRest', s.round, s.exerciseIndex, cues);
      return enter(s, 'done', s.round, s.exerciseIndex, cues);
    case 'rest':
      return enter(s, 'work', s.round, s.exerciseIndex + 1, cues);
    case 'roundRest':
      return enter(s, 'work', s.round + 1, 0, cues);
    default:
      return s;
  }
}

const running = (s: StrengthState) => s.phase !== 'idle' && s.phase !== 'done';

function countdowns(total: number, from: number, to: number, cues: StrengthCue[]) {
  if (total <= 5000) return;
  for (const k of [3, 2, 1] as const) {
    if (from > k * 1000 && to <= k * 1000) cues.push({ type: 'countdown', seconds: k });
  }
}

function tick(state: StrengthState, dtMs: number): StrengthState {
  const cues: StrengthCue[] = [];
  let s: StrengthState = { ...state, cues };
  if (!running(s) || s.paused) return s;
  let rem = Math.max(0, dtMs || 0);
  while (rem > 0 && running(s)) {
    const used = Math.min(rem, s.remainingMs);
    countdowns(s.phaseTotalMs, s.remainingMs, s.remainingMs - used, cues);
    s = { ...s, remainingMs: s.remainingMs - used, elapsedMs: s.elapsedMs + used };
    rem -= used;
    if (s.remainingMs === 0) s = advancePhase(s, cues);
  }
  return { ...s, cues };
}

function back(state: StrengthState): StrengthState {
  const cues: StrengthCue[] = [];
  const s = { ...state, cues };
  switch (s.phase) {
    case 'prepare':
      return enter(s, 'prepare', 1, 0, cues);
    case 'work': {
      const intoPhase = s.phaseTotalMs - s.remainingMs;
      if (intoPhase < 3000) {
        if (s.exerciseIndex > 0) return enter(s, 'work', s.round, s.exerciseIndex - 1, cues);
        if (s.round > 1) return enter(s, 'work', s.round - 1, LAST, cues);
      }
      return enter(s, 'work', s.round, s.exerciseIndex, cues);
    }
    case 'rest':
    case 'roundRest':
      return enter(s, 'work', s.round, s.exerciseIndex, cues);
    case 'done':
      return enter({ ...s, paused: false }, 'work', ROUTINE.rounds, LAST, cues);
    default:
      return s;
  }
}

export function reduceStrength(state: StrengthState, event: StrengthEvent): StrengthState {
  switch (event.type) {
    case 'begin':
      return state.phase === 'idle'
        ? enter({ ...state, cues: [], elapsedMs: 0, paused: false }, 'prepare', 1, 0, [])
        : { ...state, cues: [] };
    case 'tick':
      return tick(state, event.dtMs);
    case 'pause':
      return { ...state, paused: running(state), cues: [] };
    case 'resume':
      return { ...state, paused: false, cues: [] };
    case 'skip': {
      if (!running(state)) return { ...state, cues: [] };
      const cues: StrengthCue[] = [];
      return { ...advancePhase({ ...state, paused: state.paused }, cues), cues };
    }
    case 'back':
      return back(state);
    case 'reset':
      return initialStrength();
  }
}
