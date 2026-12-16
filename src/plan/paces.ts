import type { Feel, Goal, PaceRange, PaceZones, PlanState } from '@/domain/types';

/** Riegel: time₂ = time₁ × (distance₂ / distance₁)^1.06, to a 10 km distance. */
export function predict10k(distanceKm: number, seconds: number): number {
  return seconds * (10 / distanceKm) ** 1.06;
}

/** The onboarding answer sets an equivalent all-out 2 km time: 12:00, 11:15 or 10:30. */
export function startingPrediction(feel: Feel): number {
  const twoKm = { hard: 720, moderate: 675, comfortable: 630 }[feel];
  return Math.round(predict10k(2, twoKm));
}

const range = (paceSecPerKm: number, from: number, to: number): PaceRange => ({
  fast: Math.round(paceSecPerKm * from),
  slow: Math.round(paceSecPerKm * to),
});

export function zonesFromPrediction(predicted10kSeconds: number, goal: Goal): PaceZones {
  const p = predicted10kSeconds / 10; // predicted 10 km pace, s/km
  const goalPace = goal.targetSeconds / goal.distanceKm; // 360 s/km for 60:00
  return {
    predicted10kSeconds,
    // Daniels' easy range runs from about 115% to 137% of 10 km pace; the slow end is capped at 130%.
    easy: range(p, 1.15, 1.3),
    steady: range(p, 1.05, 1.1),
    tempo: range(p, 0.98, 1.02),
    goal: { fast: Math.round(goalPace - 5), slow: Math.round(goalPace) },
    fiveK: range(p, 0.95, 0.97),
  };
}

const scale = (r: PaceRange, k: number): PaceRange => ({ fast: Math.round(r.fast * k), slow: Math.round(r.slow * k) });

/** Zones from the latest benchmark (or the starting prediction), slowed by paceMultiplier. */
export function currentZones(state: PlanState): PaceZones {
  let latest = state.benchmarks[0];
  for (const b of state.benchmarks) if (!latest || b.date >= latest.date) latest = b;
  const predicted = latest ? latest.predicted10kSeconds : startingPrediction(state.profile.feel);
  const z = zonesFromPrediction(predicted, state.goal);
  const k = state.paceMultiplier;
  if (k === 1) return z;
  return { ...z, easy: scale(z.easy, k), steady: scale(z.steady, k), tempo: scale(z.tempo, k), goal: scale(z.goal, k), fiveK: scale(z.fiveK, k) };
}
