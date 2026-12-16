/** Kilometre-by-kilometre statistics for a finished run. Pure. */
import type { RunPoint, RunRecord } from '@/domain/types';

import { elevationByKm } from './elevation';

export interface KmStat {
  /** 1, 2, 3 … */
  km: number;
  /** Set on a last split shorter than a kilometre: its length in metres. */
  partialM?: number;
  /** Time spent in this split. */
  seconds: number;
  paceSecPerKm: number;
  /** Time from the start to the end of this split. */
  cumulativeSeconds: number;
  /** Pace minus the run's average pace. Negative means faster than average. */
  deltaVsAvgSec: number;
  /** Null when altitude was not recorded. */
  ascentM: number | null;
  descentM: number | null;
  /** Among full kilometres only, and only when there are at least two. */
  fastest: boolean;
  slowest: boolean;
}

export function kmStats(run: Pick<RunRecord, 'splits' | 'avgPaceSecPerKm'>, points: RunPoint[]): KmStat[] {
  const climb = elevationByKm(points);
  const pace = (seconds: number, partialM?: number) => {
    if (partialM === undefined) return seconds;
    return partialM > 0 ? seconds / (partialM / 1000) : 0;
  };
  const full = run.splits.filter((s) => s.partialM === undefined).map((s) => s.seconds);
  const best = full.length >= 2 ? Math.min(...full) : null;
  const worst = full.length >= 2 ? Math.max(...full) : null;

  let total = 0;
  return run.splits.map((s, i) => {
    total += s.seconds;
    const p = pace(s.seconds, s.partialM);
    const isFull = s.partialM === undefined;
    const stat: KmStat = {
      km: s.km,
      seconds: s.seconds,
      paceSecPerKm: p,
      cumulativeSeconds: total,
      deltaVsAvgSec: p > 0 && run.avgPaceSecPerKm > 0 ? Math.round(p - run.avgPaceSecPerKm) : 0,
      ascentM: climb[i] ? climb[i].ascentM : climb.length > 0 ? 0 : null,
      descentM: climb[i] ? climb[i].descentM : climb.length > 0 ? 0 : null,
      fastest: isFull && best !== null && s.seconds === best,
      slowest: isFull && worst !== null && s.seconds === worst && worst !== best,
    };
    if (s.partialM !== undefined) stat.partialM = s.partialM;
    return stat;
  });
}
