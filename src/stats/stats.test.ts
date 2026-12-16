/// <reference types="jest" />
import { addDays } from '@/plan';
import { completeWeeks, mkPlan, mkRun, START } from '@/plan/testkit';
import type { RunRecord } from '@/domain/types';
import {
  achievements,
  consistencyGrid,
  longRunProgress,
  newlyEarned,
  paceTrend,
  personalRecords,
  planSkyline,
  streakWeeks,
  totals,
  weekSummary,
  weeklyDistances,
} from './index';

const finite = (v: unknown) => expect(JSON.stringify(v)).not.toMatch(/NaN|Infinity|null.*NaN/);

describe('empty inputs', () => {
  const plan = mkPlan();
  it('weeklyDistances', () => {
    const r = weeklyDistances([], null, START);
    expect(r).toHaveLength(12);
    expect(r.every((w) => w.doneKm === 0 && w.plannedKm === null)).toBe(true);
    expect(r[11].isCurrent).toBe(true);
    expect(r.filter((w) => w.isCurrent)).toHaveLength(1);
  });
  it('planSkyline', () => {
    const r = planSkyline(plan, [], START);
    expect(r).toHaveLength(plan.weeks.length);
    expect(r.every((w) => w.doneKm === 0)).toBe(true);
    finite(r);
  });
  it('personalRecords', () => {
    expect(personalRecords([])).toEqual({
      longestRun: null,
      longestDuration: null,
      fastestKm: null,
      best3k: null,
      best5k: null,
      best10k: null,
    });
  });
  it('paceTrend, totals', () => {
    expect(paceTrend([])).toEqual([]);
    expect(totals([])).toEqual({ runs: 0, km: 0, seconds: 0 });
  });
  it('consistencyGrid', () => {
    const g = consistencyGrid(plan, [], START);
    expect(g).toHaveLength(12);
    expect(g.every((row) => row.length === 7)).toBe(true);
  });
  it('weekSummary, streak, longRunProgress', () => {
    expect(weekSummary(plan.weeks[0], [])).toMatchObject({ doneKm: 0, sessionsDone: 0, complete: false });
    expect(streakWeeks(plan, START)).toBe(0);
    expect(streakWeeks(plan, addDays(START, 70))).toBe(0);
    expect(longRunProgress(plan, []).every((l) => l.doneKm === null)).toBe(true);
  });
  it('achievements', () => {
    for (const p of [null, plan]) {
      const a = achievements(p, []);
      expect(a).toHaveLength(19);
      expect(a.every((x) => x.earnedOn === null && x.progress === 0)).toBe(true);
    }
    expect(newlyEarned([], [])).toEqual([]);
  });
});

describe('weeklyDistances', () => {
  it('sums runs per Sunday week and matches plan weeks', () => {
    const plan = mkPlan();
    const today = addDays(START, 14 + 3); // Wednesday of week index 2
    const runs = [
      mkRun({ id: 'a', date: START, distanceM: 2500 }),
      mkRun({ id: 'b', date: addDays(START, 6), distanceM: 1000 }), // Saturday, same week
      mkRun({ id: 'c', date: addDays(START, 7), distanceM: 4000 }),
    ];
    const r = weeklyDistances(runs, plan, today, 4);
    expect(r.map((w) => w.start)).toEqual([addDays(START, -7), START, addDays(START, 7), addDays(START, 14)]);
    expect(r[0]).toMatchObject({ doneKm: 0, plannedKm: null, isCurrent: false });
    expect(r[1].doneKm).toBeCloseTo(3.5);
    expect(r[2].doneKm).toBeCloseTo(4);
    const planned = plan.weeks[1].sessions.filter((s) => s.slot !== 'optional').reduce((a, s) => a + s.template.totalKm, 0);
    expect(r[2].plannedKm).toBeCloseTo(planned);
    expect(r[3].isCurrent).toBe(true);
  });
});

describe('multi-week scenario', () => {
  const base = mkPlan();
  const { state: plan, runs } = completeWeeks(base, 3);
  const today = addDays(START, 21 + 1); // Monday of week index 3

  it('planSkyline states and sums', () => {
    const sky = planSkyline(plan, runs, today);
    expect(sky[0].state).toBe('past');
    expect(sky[2].state).toBe('past');
    expect(sky[3].state).toBe('current');
    expect(sky[4].state).toBe('future');
    expect(sky[0].doneKm).toBeCloseTo(plan.weeks[0].sessions.filter((s) => s.slot !== 'optional').reduce((a, s) => a + s.template.totalKm, 0));
    expect(sky[0].longKm).toBe(2.5);
    expect(sky[0].index).toBe(0);
    expect(sky[0].startDate).toBe(START);
    expect(sky[3].lighter).toBe(true);
    const mile = sky.filter((s) => s.milestone);
    expect(mile.length).toBeGreaterThanOrEqual(2);
  });
  it('weekSummary', () => {
    const s = weekSummary(plan.weeks[0], runs);
    expect(s).toMatchObject({ sessionsPlanned: 2, sessionsDone: 2, complete: true });
    expect(s.plannedKm).toBeCloseTo(4.5);
    expect(s.doneKm).toBeCloseTo(4.5);
    const s3 = weekSummary(plan.weeks[3], runs);
    expect(s3).toMatchObject({ sessionsDone: 0, complete: false, doneKm: 0 });
  });
  it('longRunProgress', () => {
    const l = longRunProgress(plan, runs);
    expect(l[0]).toEqual({ index: 0, plannedKm: 2.5, doneKm: 2.5 });
    expect(l[3].doneKm).toBeNull();
  });
  it('streakWeeks', () => {
    expect(streakWeeks(plan, today)).toBe(3);
    expect(streakWeeks(plan, addDays(START, 21 + 7 + 1))).toBe(0); // week 3 finished incomplete
    expect(streakWeeks(plan, addDays(START, 2))).toBe(1); // current week 0 already complete
  });
  it('streak skips an incomplete current week but counts a complete one', () => {
    expect(streakWeeks(plan, addDays(START, 14 + 2))).toBe(3); // current week 2 complete
    const broken = completeWeeks(base, 3).state;
    broken.weeks[1].sessions.find((s) => s.slot === 'short')!.status = 'skipped';
    expect(streakWeeks(broken, today)).toBe(1);
  });
  it('totals', () => {
    const t = totals(runs);
    expect(t.runs).toBe(6);
    expect(t.km).toBeCloseTo(runs.reduce((a, r) => a + r.distanceM, 0) / 1000);
    expect(t.seconds).toBe(runs.reduce((a, r) => a + r.movingSeconds, 0));
  });
});

describe('personalRecords', () => {
  const runs: RunRecord[] = [
    mkRun({ id: 'a', date: '2026-12-01', distanceM: 5000, movingSeconds: 2000, splits: [{ km: 1, seconds: 400 }, { km: 2, seconds: 380 }, { km: 3, seconds: 410 }, { km: 4, seconds: 390 }, { km: 5, seconds: 420 }] }),
    mkRun({ id: 'b', date: '2026-12-05', distanceM: 3500, movingSeconds: 1300, splits: [{ km: 1, seconds: 370 }, { km: 2, seconds: 380 }, { km: 3, seconds: 380 }, { km: 4, seconds: 100, partialM: 150 }], timed: { distanceKm: 3, seconds: 1100 } }),
    mkRun({ id: 'c', date: '2026-12-09', distanceM: 5000, movingSeconds: 1800, timed: { distanceKm: 5, seconds: 1750 } }),
    mkRun({ id: 'd', date: '2026-12-12', distanceM: 10000, movingSeconds: 3500, timed: { distanceKm: 10, seconds: 3500 } }),
    // manual: counts only for longest run
    mkRun({ id: 'm', date: '2026-12-15', distanceM: 21000, movingSeconds: 9000, manual: true, splits: [{ km: 1, seconds: 100 }], timed: { distanceKm: 5, seconds: 900 } }),
  ];
  it('computes each record, ignoring partial splits and manual runs', () => {
    const r = personalRecords(runs);
    expect(r.longestRun).toEqual({ value: 21, date: '2026-12-15', runId: 'm' });
    expect(r.longestDuration).toEqual({ value: 3500, date: '2026-12-12', runId: 'd' });
    expect(r.fastestKm).toEqual({ value: 370, date: '2026-12-05', runId: 'b' });
    expect(r.best3k).toEqual({ value: 1100, date: '2026-12-05', runId: 'b' });
    expect(r.best5k).toEqual({ value: 1750, date: '2026-12-09', runId: 'c' });
    expect(r.best10k).toEqual({ value: 3500, date: '2026-12-12', runId: 'd' });
  });
  it('partial split is not a fastest km', () => {
    const r = personalRecords([mkRun({ id: 'p', date: '2026-12-01', splits: [{ km: 1, seconds: 500 }, { km: 2, seconds: 50, partialM: 100 }] })]);
    expect(r.fastestKm?.value).toBe(500);
  });
});

describe('paceTrend', () => {
  it('filters and sorts', () => {
    const runs = [
      mkRun({ id: 'late', date: '2026-12-10', kind: 'easy', distanceM: 3000, avgPaceSecPerKm: 380 }),
      mkRun({ id: 'q', date: '2026-12-02', kind: 'quality', distanceM: 5000 }),
      mkRun({ id: 'short', date: '2026-12-03', kind: 'easy', distanceM: 900 }),
      mkRun({ id: 'man', date: '2026-12-04', kind: 'easy', manual: true }),
      mkRun({ id: 'early', date: '2026-12-01', kind: 'long', distanceM: 5000, avgPaceSecPerKm: 420 }),
      mkRun({ id: 'free', date: '2026-12-05', kind: 'free', distanceM: 1000, avgPaceSecPerKm: 390 }),
    ];
    expect(paceTrend(runs)).toEqual([
      { date: '2026-12-01', runId: 'early', secPerKm: 420, km: 5 },
      { date: '2026-12-05', runId: 'free', secPerKm: 390, km: 1 },
      { date: '2026-12-10', runId: 'late', secPerKm: 380, km: 3 },
    ]);
  });
});

describe('consistencyGrid', () => {
  it('maps day states', () => {
    const base = mkPlan();
    const plan = completeWeeks(base, 1).state; // week 0 long+short done
    const wk1 = plan.weeks[1];
    wk1.sessions.find((s) => s.slot === 'short')!.status = 'skipped';
    const optional = plan.weeks[0].sessions.find((s) => s.slot === 'optional')!;
    optional.status = 'done';
    const free = mkRun({ id: 'fr', date: addDays(START, 9), kind: 'free' }); // week 1 Tuesday?
    const today = addDays(START, 7 + 3); // Wednesday of week 1
    const g = consistencyGrid(plan, [free], today, 3);
    expect(g).toHaveLength(3);
    expect(g[2].map((d) => d.date)).toEqual(Array.from({ length: 7 }, (_, i) => addDays(START, 7 + i)));
    expect(g[0].map((d) => d.date)[0]).toBe(addDays(START, -7));
    const week0 = g[1];
    expect(week0[0].state).toBe('done');
    expect(week0[4].state).toBe('done');
    expect(optional.date).toBe(week0[2].date);
    expect(week0[2].state).toBe('optionalDone');
    const cur = g[2];
    expect(cur[0].state).toBe('missed'); // long, still planned, in the past
    expect(cur[2].state).toBe('optionalDone'); // free run
    expect(cur[3].state).toBe('rest'); // today, nothing planned
    expect(cur[4].state).toBe('skipped');
    expect(cur[5].state).toBe('future');
    expect(g[0][3].state).toBe('rest');
  });
  it('planned only today or later', () => {
    const plan = mkPlan();
    const g = consistencyGrid(plan, [], START, 1);
    expect(g[0][0].state).toBe('planned'); // today, long run
    expect(g[0][4].state).toBe('planned');
    expect(g[0][1].state).toBe('future');
  });
});

describe('achievements', () => {
  const { state: plan16, runs: planRuns } = completeWeeks(mkPlan(), 16);
  it('plan weeks achievements take the last session date', () => {
    const a = achievements(plan16, planRuns);
    const id = (k: string) => a.find((x) => x.id === k)!;
    const lastDate = (i: number) =>
      plan16.weeks[i].sessions.filter((s) => s.slot !== 'optional').map((s) => s.date).sort().pop();
    expect(id('weeks1')).toMatchObject({ group: 'consistency', target: 1, progress: 1, earnedOn: lastDate(0) });
    expect(id('weeks4').earnedOn).toBe(lastDate(3));
    expect(id('weeks8').earnedOn).toBe(lastDate(7));
    expect(id('weeks16').earnedOn).toBe(lastDate(15));
    expect(id('weeks16').progress).toBe(1);
  });
  it('partial week progress', () => {
    const { state, runs } = completeWeeks(mkPlan(), 2);
    const a = achievements(state, runs);
    expect(a.find((x) => x.id === 'weeks4')).toMatchObject({ progress: 0.5, earnedOn: null });
  });
  it('lists in the fixed order', () => {
    expect(achievements(null, []).map((x) => x.id)).toEqual([
      'firstRun', 'run3k', 'run5k', 'run7k', 'run10k',
      'weeks1', 'weeks4', 'weeks8', 'weeks16', 'runs10', 'runs25', 'runs50',
      'km25', 'km50', 'km100', 'km250',
      'sub35five', 'sub30five', 'sub60ten',
    ]);
  });
  it('distance, count and volume achievements with dates', () => {
    const runs: RunRecord[] = [];
    for (let i = 0; i < 50; i++) {
      runs.push(mkRun({ id: 'r' + i, date: addDays('2027-01-01', i), distanceM: i === 9 ? 3000 : i === 19 ? 7000 : i === 29 ? 10000 : 5000 }));
    }
    const a = achievements(null, runs);
    const id = (k: string) => a.find((x) => x.id === k)!;
    expect(id('firstRun').earnedOn).toBe('2027-01-01');
    expect(id('run3k').earnedOn).toBe('2027-01-01'); // 5 km run first reaches 3
    expect(id('run5k').earnedOn).toBe('2027-01-01');
    expect(id('run7k').earnedOn).toBe(addDays('2027-01-01', 19));
    expect(id('run10k').earnedOn).toBe(addDays('2027-01-01', 29));
    expect(id('runs10').earnedOn).toBe(addDays('2027-01-01', 9));
    expect(id('runs25').earnedOn).toBe(addDays('2027-01-01', 24));
    expect(id('runs50').earnedOn).toBe(addDays('2027-01-01', 49));
    expect(id('km25').earnedOn).toBe('2027-01-05'); // 5 runs x 5 km
    expect(id('km50').earnedOn).not.toBeNull();
    expect(id('km100').earnedOn).not.toBeNull();
    expect(id('km250').earnedOn).not.toBeNull();
    expect(id('km250').progress).toBe(1);
    const part = achievements(null, runs.slice(0, 3));
    expect(part.find((x) => x.id === 'runs10')!.progress).toBeCloseTo(0.3);
    expect(part.find((x) => x.id === 'run10k')!.progress).toBeCloseTo(0.5);
    expect(part.find((x) => x.id === 'km25')!.earnedOn).toBeNull();
  });
  it('speed achievements', () => {
    const runs = [
      mkRun({ id: 's1', date: '2027-02-01', timed: { distanceKm: 5, seconds: 2200 } }),
      mkRun({ id: 's2', date: '2027-02-08', timed: { distanceKm: 5, seconds: 2000 } }),
      mkRun({ id: 's3', date: '2027-02-15', timed: { distanceKm: 5, seconds: 1700 } }),
      mkRun({ id: 's4', date: '2027-02-22', timed: { distanceKm: 10, seconds: 3500 } }),
      mkRun({ id: 'sm', date: '2027-02-01', manual: true, timed: { distanceKm: 5, seconds: 100 } }),
    ];
    const a = achievements(null, runs);
    const id = (k: string) => a.find((x) => x.id === k)!;
    expect(id('sub35five')).toMatchObject({ target: 2100, earnedOn: '2027-02-08', group: 'speed' });
    expect(id('sub30five')).toMatchObject({ target: 1800, earnedOn: '2027-02-15', progress: 1 });
    expect(id('sub60ten')).toMatchObject({ target: 3600, earnedOn: '2027-02-22' });
    const slow = achievements(null, [runs[0]]);
    expect(slow.find((x) => x.id === 'sub35five')).toMatchObject({ earnedOn: null });
    expect(slow.find((x) => x.id === 'sub35five')!.progress).toBeCloseTo(2100 / 2200);
    expect(slow.find((x) => x.id === 'sub60ten')!.progress).toBe(0);
  });
  it('newlyEarned', () => {
    const before = achievements(null, []);
    const after = achievements(null, [mkRun({ id: 'x', date: '2027-03-01', distanceM: 3000 })]);
    expect(newlyEarned(before, after).map((a) => a.id)).toEqual(['firstRun', 'run3k']);
    expect(newlyEarned(after, after)).toEqual([]);
  });
});
