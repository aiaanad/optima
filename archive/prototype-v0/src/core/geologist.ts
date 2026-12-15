import type {
  ControlPoint,
  Interval,
  IntervalState,
  KnownPoint,
} from './types';
import { ECON } from './economy';
import { soilValue } from './soil';

export interface GeologistInit {
  known: KnownPoint[];
  intervals: IntervalState[];
  B_rem: number;
  f_best: number;
  x_best: number;
  boreholes: number;
  error?: 'budget';
}

export interface GeologistState {
  known: KnownPoint[];
  intervals: IntervalState[];
  B_rem: number;
  f_best: number;
  x_best: number;
  boreholes: number;
  converged: boolean;
}

export function price(k: number, sumWidth: number, W: number): number {
  return (
    ECON.P0 *
    (1 + ECON.ALPHA * k) *
    (1 + ECON.BETA * (sumWidth / W))
  );
}

export function coneR(
  a: number,
  b: number,
  fa: number,
  fb: number,
  L: number,
): number {
  return (fa + fb - L * (b - a)) / 2;
}

export function seedEndpoints(
  keptD: Interval[],
  control: ControlPoint[],
  B_rem: number,
  W: number,
): GeologistInit {
  const sumWidth = keptD.reduce((sum, interval) => sum + interval.x1 - interval.x0, 0);
  const known: KnownPoint[] = [];
  const intervals: IntervalState[] = [];
  let remaining = B_rem;
  let f_best = Number.POSITIVE_INFINITY;
  let x_best = 0;
  let boreholes = 0;

  for (const interval of keptD) {
    const endpointValues: number[] = [];
    for (const x of [interval.x0, interval.x1]) {
      const boreCost = price(boreholes + 1, sumWidth, W);
      if (remaining < boreCost) {
        return {
          known,
          intervals,
          B_rem: remaining,
          f_best,
          x_best,
          boreholes,
          error: 'budget',
        };
      }

      const y = soilValue(control, x);
      known.push({ x, y });
      endpointValues.push(y);
      remaining -= boreCost;
      boreholes += 1;
      if (y < f_best) {
        f_best = y;
        x_best = x;
      }
    }

    const fa = endpointValues[0];
    const fb = endpointValues[1];
    if (fa !== undefined && fb !== undefined) {
      intervals.push({ a: interval.x0, b: interval.x1, fa, fb });
    }
  }

  return { known, intervals, B_rem: remaining, f_best, x_best, boreholes };
}

export function stepPijavsky(
  s: GeologistState,
  control: ControlPoint[],
  L: number,
  W: number,
  epsilon: number,
): GeologistState {
  if (s.intervals.length === 0) {
    return { ...s, converged: true };
  }

  let selectedIndex = 0;
  let minimumRisk = Number.POSITIVE_INFINITY;
  for (let i = 0; i < s.intervals.length; i += 1) {
    const interval = s.intervals[i];
    if (interval === undefined) {
      continue;
    }
    const risk = coneR(interval.a, interval.b, interval.fa, interval.fb, L);
    if (risk < minimumRisk) {
      minimumRisk = risk;
      selectedIndex = i;
    }
  }

  if (minimumRisk >= s.f_best - epsilon) {
    return { ...s, converged: true };
  }

  const selected = s.intervals[selectedIndex];
  if (selected === undefined) {
    return { ...s, converged: true };
  }

  const sumWidth = s.intervals.reduce(
    (sum, interval) => sum + interval.b - interval.a,
    0,
  );
  const boreCost = price(s.boreholes + 1, sumWidth, W);
  if (s.B_rem < boreCost) {
    return s;
  }

  const candidate =
    (selected.a + selected.b) / 2 + (selected.fa - selected.fb) / (2 * L);
  const x_new = Math.min(selected.b, Math.max(selected.a, candidate));
  const y_new = soilValue(control, x_new);
  const known = [...s.known, { x: x_new, y: y_new }];
  const intervals = s.intervals.flatMap((interval, index) =>
    index === selectedIndex
      ? [
          { a: selected.a, b: x_new, fa: selected.fa, fb: y_new },
          { a: x_new, b: selected.b, fa: y_new, fb: selected.fb },
        ]
      : [interval],
  );
  const isNewBest = y_new < s.f_best;

  return {
    known,
    intervals,
    B_rem: s.B_rem - boreCost,
    f_best: isNewBest ? y_new : s.f_best,
    x_best: isNewBest ? x_new : s.x_best,
    boreholes: s.boreholes + 1,
    converged: false,
  };
}
