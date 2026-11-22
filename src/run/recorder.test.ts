import { describe, expect, it } from '@jest/globals';
import type { Cue, RecorderEvent, RecorderState, RunPoint, Segment } from '@/domain/types';
import { haversineM, initialRecorder, reduceRecorder, toRunRecord } from './index';

const M_PER_DEG = 111194.93;
const T0 = new Date(2026, 10, 22, 19, 0, 0).getTime();

function pt(t: number, northM: number, acc = 5): RunPoint {
  return { t, lat: 32 + northM / M_PER_DEG, lon: 34.8, acc };
}

function start(segments: Segment[] = [], easeOffFasterThan?: number, t = T0): RecorderState {
  const ev: RecorderEvent = { type: 'start', t, segments, easeOffFasterThan };
  return reduceRecorder(initialRecorder(), ev);
}

interface Fed {
  state: RecorderState;
  t: number;
  n: number;
  cues: Cue[];
}

/** One GPS fix per second at a constant speed, starting at (t, n). Emits the first fix at t itself. */
function feed(state: RecorderState, t: number, n: number, mps: number, secs: number, withFirst = true): Fed {
  const cues: Cue[] = [];
  let s = state;
  let curT = t;
  let curN = n;
  for (let i = 0; i <= secs; i++) {
    if (i === 0 && !withFirst) continue;
    s = reduceRecorder(s, { type: 'point', point: pt(curT, curN) });
    cues.push(...s.cues);
    if (i < secs) {
      curT += 1000;
      curN += mps;
    }
  }
  return { state: s, t: curT, n: curN, cues };
}

function ticks(state: RecorderState, from: number, secs: number): RecorderState {
  let s = state;
  for (let i = 1; i <= secs; i++) s = reduceRecorder(s, { type: 'tick', t: from + i * 1000 });
  return s;
}

describe('haversineM', () => {
  it('measures 1 km due north', () => {
    expect(haversineM({ lat: 32, lon: 34.8 }, { lat: 32 + 1000 / M_PER_DEG, lon: 34.8 })).toBeCloseTo(1000, 0);
  });
  it('is zero for the same point', () => {
    expect(haversineM({ lat: 32, lon: 34.8 }, { lat: 32, lon: 34.8 })).toBe(0);
  });
});

describe('initial state and purity', () => {
  it('starts idle with nothing recorded', () => {
    const s = initialRecorder();
    expect(s.status).toBe('idle');
    expect(s.distanceM).toBe(0);
    expect(s.currentPaceSecPerKm).toBeNull();
    expect(s.cues).toEqual([]);
  });

  it('start makes the state running and copies the segments', () => {
    const segs: Segment[] = [{ kind: 'easy', zone: 'easy', distanceM: 2000 }];
    const s = start(segs);
    expect(s.status).toBe('running');
    expect(s.startedAt).toBe(T0);
    expect(s.segments).toEqual(segs);
  });

  it('never mutates its input', () => {
    const s0 = start([{ kind: 'easy', zone: 'easy', distanceM: 500 }], 300);
    const run = feed(s0, T0, 0, 4, 20).state;
    const snapshot = JSON.stringify(run);
    reduceRecorder(run, { type: 'point', point: pt(T0 + 21000, 84) });
    reduceRecorder(run, { type: 'tick', t: T0 + 22000 });
    reduceRecorder(run, { type: 'finish', t: T0 + 23000 });
    expect(JSON.stringify(run)).toBe(snapshot);
  });

  it('ignores points before start', () => {
    const s = reduceRecorder(initialRecorder(), { type: 'point', point: pt(T0, 0) });
    expect(s.points).toEqual([]);
  });
});

describe('GPS filtering', () => {
  it('drops points with accuracy worse than 30 m, keeps 30 m', () => {
    let s = start();
    s = reduceRecorder(s, { type: 'point', point: pt(T0, 0) });
    s = reduceRecorder(s, { type: 'point', point: pt(T0 + 1000, 4, 31) });
    expect(s.points).toHaveLength(1);
    expect(s.distanceM).toBe(0);
    s = reduceRecorder(s, { type: 'point', point: pt(T0 + 2000, 8, 30) });
    expect(s.points).toHaveLength(2);
    expect(s.distanceM).toBeCloseTo(8, 1);
  });

  it('drops a speed jump (over 8 m/s) and re-anchors without adding distance', () => {
    let s = start();
    s = reduceRecorder(s, { type: 'point', point: pt(T0, 0) });
    s = reduceRecorder(s, { type: 'point', point: pt(T0 + 1000, 500) });
    expect(s.distanceM).toBe(0);
    // Running on from the new anchor counts again, relative to the jump point.
    s = reduceRecorder(s, { type: 'point', point: pt(T0 + 2000, 504) });
    expect(s.distanceM).toBeCloseTo(4, 1);
  });

  it('accepts a speed just under the limit', () => {
    let s = start();
    s = reduceRecorder(s, { type: 'point', point: pt(T0, 0) });
    s = reduceRecorder(s, { type: 'point', point: pt(T0 + 1000, 7.9) });
    expect(s.distanceM).toBeCloseTo(7.9, 1);
  });

  it('ignores movement under 3 m, and counts it once it adds up', () => {
    let s = start();
    s = reduceRecorder(s, { type: 'point', point: pt(T0, 0) });
    s = reduceRecorder(s, { type: 'point', point: pt(T0 + 1000, 2) });
    expect(s.distanceM).toBe(0);
    expect(s.points).toHaveLength(1);
    s = reduceRecorder(s, { type: 'point', point: pt(T0 + 2000, 3.5) });
    expect(s.distanceM).toBeCloseTo(3.5, 1);
  });
});

describe('time, pause and auto-pause', () => {
  it('advances movingMs with ticks and points while running', () => {
    let s = start();
    s = ticks(s, T0, 5);
    expect(s.movingMs).toBe(5000);
  });

  it('does not count time while manually paused, and resumes cleanly', () => {
    let s = feed(start(), T0, 0, 3, 10);
    const moving = s.state.movingMs;
    let st = reduceRecorder(s.state, { type: 'pause', t: s.t });
    expect(st.status).toBe('paused');
    st = ticks(st, s.t, 60);
    expect(st.movingMs).toBe(moving);
    const t2 = s.t + 60000;
    st = reduceRecorder(st, { type: 'resume', t: t2 });
    expect(st.status).toBe('running');
    // First fix after resume is far away: it only re-anchors, no phantom distance.
    const before = st.distanceM;
    st = reduceRecorder(st, { type: 'point', point: pt(t2 + 1000, s.n + 200) });
    expect(st.distanceM).toBe(before);
    st = reduceRecorder(st, { type: 'point', point: pt(t2 + 2000, s.n + 204) });
    expect(st.distanceM).toBeCloseTo(before + 4, 1);
  });

  it('auto-pauses after 10 s standing still and stops counting time', () => {
    const run = feed(start(), T0, 0, 3, 20);
    let s = ticks(run.state, run.t, 9);
    expect(s.autoPaused).toBe(false);
    s = ticks(run.state, run.t, 11);
    expect(s.autoPaused).toBe(true);
    const frozen = s.movingMs;
    s = ticks(run.state, run.t, 30);
    expect(s.movingMs).toBe(frozen);
    expect(s.status).toBe('running');
    expect(s.currentPaceSecPerKm).toBeNull();
  });

  it('resumes when movement starts again', () => {
    const run = feed(start(), T0, 0, 3, 20);
    let s = ticks(run.state, run.t, 15);
    expect(s.autoPaused).toBe(true);
    const frozen = s.movingMs;
    const t = run.t + 16000;
    s = reduceRecorder(s, { type: 'point', point: pt(t, run.n + 3 * 16) });
    expect(s.autoPaused).toBe(false);
    s = reduceRecorder(s, { type: 'tick', t: t + 2000 });
    expect(s.movingMs).toBe(frozen + 2000);
  });

  it('keeps moving time while GPS jitters under 3 m but the runner keeps running', () => {
    const run = feed(start(), T0, 0, 3, 30);
    expect(run.state.autoPaused).toBe(false);
  });
});

describe('current pace over a 15 s window', () => {
  it('is null before there is movement', () => {
    expect(start().currentPaceSecPerKm).toBeNull();
    const s = reduceRecorder(start(), { type: 'point', point: pt(T0, 0) });
    expect(s.currentPaceSecPerKm).toBeNull();
  });

  it('follows speed changes within about 15 s', () => {
    const a = feed(start(), T0, 0, 3, 30); // 333 s/km
    expect(a.state.currentPaceSecPerKm).toBeCloseTo(1000 / 3, 0);
    const b = feed(a.state, a.t + 1000, a.n + 4, 4, 14, true); // 250 s/km for 15 fixes
    expect(b.state.currentPaceSecPerKm).toBeCloseTo(250, -1);
    expect(b.state.currentPaceSecPerKm as number).toBeLessThan(260);
  });

  it('does not average over the whole run', () => {
    const a = feed(start(), T0, 0, 2, 120);
    const b = feed(a.state, a.t + 1000, a.n + 4, 5, 20);
    expect(b.state.currentPaceSecPerKm as number).toBeCloseTo(200, -1);
  });

  it('returns to null when standing still for 15 s', () => {
    const run = feed(start(), T0, 0, 3, 20);
    const s = ticks(run.state, run.t, 16);
    expect(s.currentPaceSecPerKm).toBeNull();
  });
});

describe('km cues and splits', () => {
  it('emits one km cue per whole km with the split seconds', () => {
    const run = feed(start(), T0, 0, 4, 520); // 2080 m at 250 s/km
    const kmCues = run.cues.filter((c) => c.type === 'km');
    expect(kmCues).toHaveLength(2);
    expect(kmCues[0]).toMatchObject({ type: 'km', km: 1 });
    expect((kmCues[0] as { splitSeconds: number }).splitSeconds).toBeCloseTo(250, 0);
    expect((kmCues[1] as { splitSeconds: number }).splitSeconds).toBeCloseTo(250, 0);
    expect(run.state.splits.map((x) => x.km)).toEqual([1, 2]);
  });

  it('cues belong only to the latest event', () => {
    const run = feed(start(), T0, 0, 4, 252);
    const hitKm = reduceRecorder(start(), { type: 'tick', t: T0 + 1 });
    expect(hitKm.cues).toEqual([]);
    const next = reduceRecorder(run.state, { type: 'tick', t: run.t + 1000 });
    expect(next.cues).toEqual([]);
  });

  it('finish adds a partial split when at least 50 m remain', () => {
    const run = feed(start(), T0, 0, 4, 325); // 1300 m
    const fin = reduceRecorder(run.state, { type: 'finish', t: run.t });
    expect(fin.status).toBe('finished');
    expect(fin.splits).toHaveLength(2);
    expect(fin.splits[1].km).toBe(2);
    expect(fin.splits[1].partialM).toBeCloseTo(300, 0);
    expect(fin.splits[1].seconds).toBeCloseTo(75, 0);
    expect(fin.splits[0].partialM).toBeUndefined();
  });

  it('finish adds no partial split under 50 m', () => {
    const run = feed(start(), T0, 0, 4, 262); // 1048 m
    const fin = reduceRecorder(run.state, { type: 'finish', t: run.t });
    expect(fin.splits).toHaveLength(1);
  });
});

describe('segments', () => {
  const segs: Segment[] = [
    { kind: 'warmup', zone: 'easy', distanceM: 500 },
    { kind: 'rep', zone: 'tempo', distanceM: 500 },
    { kind: 'cooldown', zone: 'easy', distanceM: 500 },
  ];

  it('emits a segment cue on each change and sessionDone once, the run continues', () => {
    const run = feed(start(segs), T0, 0, 5, 400); // 2000 m
    const segCues = run.cues.filter((c) => c.type === 'segment');
    expect(segCues).toHaveLength(2);
    expect(segCues[0]).toMatchObject({ index: 1, of: 3, segment: segs[1] });
    expect(segCues[1]).toMatchObject({ index: 2, of: 3 });
    expect(run.cues.filter((c) => c.type === 'sessionDone')).toHaveLength(1);
    expect(run.state.status).toBe('running');
    expect(run.state.distanceM).toBeGreaterThan(1900);
  });

  it('tracks index and metres inside the current segment', () => {
    const run = feed(start(segs), T0, 0, 5, 140); // 700 m
    expect(run.state.segmentIndex).toBe(1);
    expect(run.state.segmentDistanceM).toBeCloseTo(200, 0);
  });

  it('a free run has no segment or session cues', () => {
    const run = feed(start([]), T0, 0, 5, 300);
    expect(run.cues.filter((c) => c.type === 'segment' || c.type === 'sessionDone')).toEqual([]);
  });

  it('crossing two segments in one fix emits both cues in order', () => {
    const tiny: Segment[] = [
      { kind: 'warmup', zone: 'easy', distanceM: 2 },
      { kind: 'easy', zone: 'easy', distanceM: 2 },
      { kind: 'cooldown', zone: 'easy', distanceM: 2 },
    ];
    let s = start(tiny);
    s = reduceRecorder(s, { type: 'point', point: pt(T0, 0) });
    s = reduceRecorder(s, { type: 'point', point: pt(T0 + 1000, 7) });
    expect(s.cues.map((c) => c.type)).toEqual(['segment', 'segment', 'sessionDone']);
  });
});

describe('timed segment capture', () => {
  const segs: Segment[] = [
    { kind: 'warmup', zone: 'easy', distanceM: 300 },
    { kind: 'timed', zone: 'timed', distanceM: 1000 },
    { kind: 'cooldown', zone: 'easy', distanceM: 200 },
  ];

  it('captures distance and time of the timed part only', () => {
    const run = feed(start(segs), T0, 0, 4, 400); // 1600 m total at 4 m/s
    expect(run.state.timedDistanceM).toBeCloseTo(1000, 0);
    expect(run.state.timedMs).toBeCloseTo(250000, -3);
    const fin = reduceRecorder(run.state, { type: 'finish', t: run.t });
    const rec = toRunRecord(fin, { id: 'r1', kind: 'benchmark' });
    expect(rec.timed).toEqual({ distanceKm: 1, seconds: expect.any(Number) });
    expect(Math.abs((rec.timed as { seconds: number }).seconds - 250)).toBeLessThanOrEqual(2);
  });

  it('leaves timed undefined when the timed distance was not reached', () => {
    const run = feed(start(segs), T0, 0, 4, 200); // 800 m, 500 m into the timed part
    const fin = reduceRecorder(run.state, { type: 'finish', t: run.t });
    expect(toRunRecord(fin, { id: 'r2', kind: 'benchmark' }).timed).toBeUndefined();
  });

  it('counts timed time during a stop inside the timed segment only while moving', () => {
    const run = feed(start(segs), T0, 0, 4, 100); // 400 m: 100 m into the timed part
    const before = run.state.timedMs;
    const s = ticks(run.state, run.t, 30); // stands still, auto-pauses after 10 s
    expect(s.timedMs).toBeLessThanOrEqual(before + 10000);
    expect(s.timedMs).toBeGreaterThan(before);
  });
});

describe('easeOff cue', () => {
  it('fires after 60 s continuously faster than the limit', () => {
    const run = feed(start([], 300), T0, 0, 4, 70); // 250 s/km, limit 300
    const eases = run.cues.filter((c) => c.type === 'easeOff');
    expect(eases).toHaveLength(1);
  });

  it('does not fire before 60 s', () => {
    const run = feed(start([], 300), T0, 0, 4, 55);
    expect(run.cues.filter((c) => c.type === 'easeOff')).toHaveLength(0);
  });

  it('fires at most once every 3 minutes', () => {
    const run = feed(start([], 300), T0, 0, 4, 200);
    expect(run.cues.filter((c) => c.type === 'easeOff')).toHaveLength(1);
    const longer = feed(start([], 300), T0, 0, 4, 400);
    expect(longer.cues.filter((c) => c.type === 'easeOff')).toHaveLength(2);
  });

  it('resets when the runner slows to the limit', () => {
    const fast = feed(start([], 300), T0, 0, 4, 40);
    const slow = feed(fast.state, fast.t + 1000, fast.n + 3, 3, 40); // 333 s/km
    const fast2 = feed(slow.state, slow.t + 1000, slow.n + 4, 4, 40);
    const all = [...fast.cues, ...slow.cues, ...fast2.cues];
    expect(all.filter((c) => c.type === 'easeOff')).toHaveLength(0);
  });

  it('never fires without a limit', () => {
    const run = feed(start([]), T0, 0, 4, 200);
    expect(run.cues.filter((c) => c.type === 'easeOff')).toHaveLength(0);
  });
});

describe('gaps, tunnels and zero-distance runs', () => {
  it('30 s with no fix adds the straight-line distance when plausible, time keeps counting', () => {
    const a = feed(start(), T0, 0, 3, 20);
    const s1 = ticks(a.state, a.t, 30);
    expect(s1.movingMs).toBeGreaterThanOrEqual(a.state.movingMs + 10000);
    const s2 = reduceRecorder(s1, { type: 'point', point: pt(a.t + 30000, a.n + 90) });
    expect(s2.distanceM).toBeCloseTo(a.state.distanceM + 90, 0);
    expect(Number.isFinite(s2.movingMs)).toBe(true);
  });

  it('30 s with no fix and an impossible jump adds nothing', () => {
    const a = feed(start(), T0, 0, 3, 20);
    const s = reduceRecorder(a.state, { type: 'point', point: pt(a.t + 30000, a.n + 600) });
    expect(s.distanceM).toBeCloseTo(a.state.distanceM, 5);
    expect(s.currentPaceSecPerKm === null || Number.isFinite(s.currentPaceSecPerKm)).toBe(true);
  });

  it('a run with no movement never divides by zero', () => {
    let s = start();
    s = ticks(s, T0, 40);
    expect(s.currentPaceSecPerKm).toBeNull();
    s = reduceRecorder(s, { type: 'finish', t: T0 + 41000 });
    const rec = toRunRecord(s, { id: 'z', kind: 'free' });
    expect(rec.distanceM).toBe(0);
    expect(rec.avgPaceSecPerKm).toBe(0);
    expect(rec.splits).toEqual([]);
    expect(rec.timed).toBeUndefined();
  });

  it('two identical timestamps do not produce NaN or Infinity', () => {
    let s = start();
    s = reduceRecorder(s, { type: 'point', point: pt(T0, 0) });
    s = reduceRecorder(s, { type: 'point', point: pt(T0, 10) });
    expect(Number.isFinite(s.distanceM)).toBe(true);
    expect(s.distanceM).toBe(0);
  });

  it('finish and pause without start do nothing harmful', () => {
    const s = reduceRecorder(initialRecorder(), { type: 'finish', t: T0 });
    expect(s.status).toBe('idle');
  });
});

describe('toRunRecord', () => {
  it('fills the record from a finished run', () => {
    const run = feed(start(), T0, 0, 4, 300); // 1200 m in 300 s
    const fin = reduceRecorder(run.state, { type: 'finish', t: run.t });
    const rec = toRunRecord(fin, { id: 'abc', sessionId: 'w01-long', kind: 'long' });
    expect(rec).toMatchObject({ id: 'abc', sessionId: 'w01-long', kind: 'long', startedAt: T0, endedAt: run.t, date: '2026-11-22' });
    expect(rec.distanceM).toBeCloseTo(1200, 0);
    expect(rec.movingSeconds).toBe(300);
    expect(rec.avgPaceSecPerKm).toBeCloseTo(250, 0);
    expect(rec.splits).toHaveLength(2);
  });

  it('dates a run by its local start, also just before midnight', () => {
    const late = new Date(2026, 10, 21, 23, 50, 0).getTime(); // Saturday night
    const run = feed(start([], undefined, late), late, 0, 3, 1200); // runs past midnight
    const fin = reduceRecorder(run.state, { type: 'finish', t: run.t });
    expect(toRunRecord(fin, { id: 'n', kind: 'free' }).date).toBe('2026-11-21');
  });
});
