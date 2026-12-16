/// <reference types="jest" />
import { ROUTINE, initialStrength, reduceStrength, totalSeconds, StrengthState } from './index';

const begin = () => reduceStrength(initialStrength(), { type: 'begin' });
const tick = (s: StrengthState, ms: number) => reduceStrength(s, { type: 'tick', dtMs: ms });

describe('ROUTINE', () => {
  it('matches the spec', () => {
    expect(ROUTINE.rounds).toBe(2);
    expect(ROUTINE.exercises.map((e) => e.id)).toEqual(['squats', 'reverseLunges', 'calfRaises', 'gluteBridges', 'plank']);
    expect(ROUTINE.exercises.map((e) => e.workSeconds)).toEqual([45, 60, 40, 45, 30]);
    expect(ROUTINE.exercises[1]).toMatchObject({ reps: 8, perSide: true });
    expect(ROUTINE.exercises[4]).toMatchObject({ holdSeconds: 30 });
    expect([ROUTINE.restSeconds, ROUTINE.roundRestSeconds, ROUTINE.prepareSeconds]).toEqual([30, 60, 5]);
  });
  it('totalSeconds', () => {
    expect(totalSeconds()).toBe(5 + 2 * (220 + 4 * 30) + 60);
  });
});

describe('flow', () => {
  it('starts idle and begins into prepare', () => {
    const s = initialStrength();
    expect(s).toMatchObject({ phase: 'idle', elapsedMs: 0, paused: false, cues: [] });
    expect(tick(s, 5000)).toMatchObject({ phase: 'idle', elapsedMs: 0 });
    expect(begin()).toMatchObject({ phase: 'prepare', round: 1, exerciseIndex: 0, remainingMs: 5000, phaseTotalMs: 5000 });
  });
  it('prepare to work to rest, with cues', () => {
    let s = tick(begin(), 5000);
    expect(s).toMatchObject({ phase: 'work', round: 1, exerciseIndex: 0, remainingMs: 45000 });
    expect(s.cues).toEqual([{ type: 'start', exerciseIndex: 0, round: 1 }]);
    s = tick(s, 45000);
    expect(s).toMatchObject({ phase: 'rest', exerciseIndex: 0, remainingMs: 30000, phaseTotalMs: 30000 });
    expect(s.cues).toContainEqual({ type: 'rest', nextExerciseIndex: 1 });
  });
  it('a single large tick crosses several phases and carries the remainder', () => {
    const s = tick(begin(), 5000 + 45000 + 30000 + 1000);
    expect(s).toMatchObject({ phase: 'work', round: 1, exerciseIndex: 1, remainingMs: 59000, elapsedMs: 81000 });
    expect(s.cues.filter((c) => c.type === 'start')).toEqual([
      { type: 'start', exerciseIndex: 0, round: 1 },
      { type: 'start', exerciseIndex: 1, round: 1 },
    ]);
  });
  it('round rest after the last exercise of round 1, then round 2', () => {
    let s = tick(begin(), 5000 + 220000 + 4 * 30000);
    expect(s).toMatchObject({ phase: 'roundRest', round: 1, remainingMs: 60000, phaseTotalMs: 60000 });
    expect(s.cues).toContainEqual({ type: 'rest', nextExerciseIndex: 0 });
    s = tick(s, 60000);
    expect(s).toMatchObject({ phase: 'work', round: 2, exerciseIndex: 0 });
    expect(s.cues.filter((c) => c.type !== 'countdown')).toEqual([{ type: 'start', exerciseIndex: 0, round: 2 }]);
    expect(s.cues.filter((c) => c.type === 'countdown')).toHaveLength(3);
  });
  it('ends in done with no rest after the final exercise', () => {
    const total = totalSeconds() * 1000;
    const s = tick(begin(), total - 1);
    expect(s).toMatchObject({ phase: 'work', round: 2, exerciseIndex: 4 });
    const d = tick(s, 1);
    expect(d).toMatchObject({ phase: 'done', remainingMs: 0, elapsedMs: total });
    expect(d.cues).toEqual([{ type: 'done' }]);
    expect(d.cues.some((c) => c.type === 'rest')).toBe(false);
    // extra ticks do nothing
    expect(tick(d, 10000)).toMatchObject({ phase: 'done', elapsedMs: total, cues: [] });
    // a huge tick also ends cleanly with the done cue
    const big = tick(begin(), 10 * total);
    expect(big.phase).toBe('done');
    expect(big.elapsedMs).toBe(total);
    expect(big.cues.filter((c) => c.type === 'done')).toHaveLength(1);
  });
});

describe('countdown cues', () => {
  it('fires at 3, 2, 1 seconds remaining in long phases only', () => {
    let s = tick(begin(), 5000); // work 45s
    s = tick(s, 41000); // 4s left
    expect(s.cues).toEqual([]);
    s = tick(s, 1000);
    expect(s.cues).toEqual([{ type: 'countdown', seconds: 3 }]);
    s = tick(s, 1000);
    expect(s.cues).toEqual([{ type: 'countdown', seconds: 2 }]);
    s = tick(s, 1000);
    expect(s.cues).toEqual([{ type: 'countdown', seconds: 1 }]);
  });
  it('one tick over several thresholds emits all of them in order', () => {
    let s = tick(begin(), 5000);
    s = tick(s, 41000);
    s = tick(s, 3500);
    expect(s.cues).toEqual([
      { type: 'countdown', seconds: 3 },
      { type: 'countdown', seconds: 2 },
      { type: 'countdown', seconds: 1 },
    ]);
  });
  it('no countdown in the 5 second prepare phase', () => {
    const s = tick(begin(), 4500);
    expect(s.phase).toBe('prepare');
    expect(s.cues).toEqual([]);
  });
  it('fires in rest phases and does not fire on skip', () => {
    let s = tick(begin(), 5000 + 45000);
    s = tick(s, 27000);
    expect(s.phase).toBe('rest');
    expect(s.cues).toEqual([{ type: 'countdown', seconds: 3 }]);
    s = reduceStrength(s, { type: 'skip' });
    expect(s.cues.some((c) => c.type === 'countdown')).toBe(false);
  });
});

describe('pause, skip, back, reset', () => {
  it('pause freezes time; resume continues', () => {
    let s = tick(begin(), 2000);
    s = reduceStrength(s, { type: 'pause' });
    expect(s.paused).toBe(true);
    const t = tick(s, 10000);
    expect(t).toMatchObject({ remainingMs: 3000, elapsedMs: 2000, phase: 'prepare', cues: [] });
    const r = reduceStrength(t, { type: 'resume' });
    expect(r.paused).toBe(false);
    expect(tick(r, 3000).phase).toBe('work');
  });
  it('skip jumps to the next phase, and ends on done after the last exercise', () => {
    let s = reduceStrength(begin(), { type: 'skip' });
    expect(s).toMatchObject({ phase: 'work', exerciseIndex: 0 });
    expect(s.cues).toEqual([{ type: 'start', exerciseIndex: 0, round: 1 }]);
    s = reduceStrength(s, { type: 'skip' });
    expect(s).toMatchObject({ phase: 'rest' });
    expect(s.cues).toEqual([{ type: 'rest', nextExerciseIndex: 1 }]);
    s = reduceStrength(s, { type: 'skip' });
    expect(s).toMatchObject({ phase: 'work', exerciseIndex: 1 });
    for (let i = 0; i < 100 && s.phase !== 'done'; i++) s = reduceStrength(s, { type: 'skip' });
    expect(s.phase).toBe('done');
    expect(s.cues).toEqual([{ type: 'done' }]);
  });
  it('back restarts the current work phase, or the previous exercise within 3 s', () => {
    let s = tick(begin(), 5000 + 45000 + 30000 + 20000); // ex1, 20 s in
    let b = reduceStrength(s, { type: 'back' });
    expect(b).toMatchObject({ phase: 'work', exerciseIndex: 1, remainingMs: 60000 });
    expect(b.cues).toEqual([{ type: 'start', exerciseIndex: 1, round: 1 }]);
    s = tick(b, 2000);
    b = reduceStrength(s, { type: 'back' });
    expect(b).toMatchObject({ phase: 'work', exerciseIndex: 0, remainingMs: 45000 });
    // first exercise of round 2 goes back to the last of round 1
    let r2 = tick(begin(), 5000 + 220000 + 4 * 30000 + 60000 + 1000);
    expect(r2).toMatchObject({ round: 2, exerciseIndex: 0 });
    r2 = reduceStrength(r2, { type: 'back' });
    expect(r2).toMatchObject({ phase: 'work', round: 1, exerciseIndex: 4 });
    // very first exercise just restarts itself
    const first = reduceStrength(tick(begin(), 5500), { type: 'back' });
    expect(first).toMatchObject({ phase: 'work', round: 1, exerciseIndex: 0, remainingMs: 45000 });
  });
  it('back from rest restarts the exercise just finished', () => {
    const s = tick(begin(), 5000 + 45000 + 10000);
    expect(reduceStrength(s, { type: 'back' })).toMatchObject({ phase: 'work', exerciseIndex: 0 });
  });
  it('reset returns to idle', () => {
    expect(reduceStrength(tick(begin(), 9000), { type: 'reset' })).toEqual(initialStrength());
  });
  it('never mutates the input', () => {
    const s = begin();
    const copy = JSON.parse(JSON.stringify(s));
    for (const e of [{ type: 'tick', dtMs: 60000 }, { type: 'skip' }, { type: 'back' }, { type: 'pause' }] as const) {
      reduceStrength(s, e);
    }
    expect(s).toEqual(copy);
  });
});
