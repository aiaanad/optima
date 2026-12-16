import type { Interval, IntervalState, KnownPoint, UpgradeFlags } from './types';

export const P0 = 7;
export const ALPHA_P = 0.08;
export const BETA_P = 0.25;
export const EPS_PIJAVSKY = 1.25;
const EPS = 1e-6;

export interface GeologistSlice {
  keptD_j: Interval[];
  intervals: IntervalState[];
  known: KnownPoint[];
  f_best: number;
  s_best: number;
  boreholes: number;
  converged: boolean;
  B_rem: number;
}

export function totalIntervalsWidth(intervals: Interval[]): number {
  return intervals.reduce((sum, iv) => sum + Math.max(0, iv.x1 - iv.x0), 0);
}

export function boreholePrice(
  k: number,
  keptD: Interval[],
  W: number,
  upgrades: UpgradeFlags,
  level: 1 | 2 | 3 | 4,
): number {
  const base = upgrades.lipschitz_gauge ? P0 * 0.85 : P0;
  const masterDiscount = level === 4 ? 0.9 : 1.0;
  const widthRatio = W > 0 ? totalIntervalsWidth(keptD) / W : 0;
  const price = base * masterDiscount * (1 + ALPHA_P * k) * (1 + BETA_P * widthRatio);
  return Number(price.toFixed(2));
}

export function isInsideIntervals(s: number, intervals: Interval[]): boolean {
  return intervals.some((iv) => s >= iv.x0 - EPS && s <= iv.x1 + EPS);
}

export function computeIntervalsState(
  known: KnownPoint[],
  keptD: Interval[],
  L: number,
): IntervalState[] {
  const safeL = Math.max(0.01, L);
  const out: IntervalState[] = [];

  for (const iv of keptD) {
    const pts = known
      .filter((p) => p.s >= iv.x0 - EPS && p.s <= iv.x1 + EPS)
      .sort((p1, p2) => p1.s - p2.s);

    for (let i = 0; i < pts.length - 1; i += 1) {
      const left = pts[i]!;
      const right = pts[i + 1]!;
      const width = right.s - left.s;
      if (width <= 1e-3) continue;

      const R = (left.f + right.f - safeL * width) / 2;
      const rawX = (left.s + right.s) / 2 + (left.f - right.f) / (2 * safeL);
      const margin = Math.min(0.02, width * 0.1);
      const xStar = Math.max(left.s + margin, Math.min(right.s - margin, rawX));

      out.push({
        a: left.s,
        b: right.s,
        fa: left.f,
        fb: right.f,
        R: Number(R.toFixed(4)),
        xStar: Number(xStar.toFixed(4)),
      });
    }
  }

  return out;
}

export function checkConverged(intervals: IntervalState[], fBest: number): boolean {
  if (intervals.length === 0 || !Number.isFinite(fBest)) return false;
  let minR = Infinity;
  for (const iv of intervals) {
    if (iv.R < minR) minR = iv.R;
  }
  return minR >= fBest - EPS_PIJAVSKY;
}

export function seedEndpoints(
  keptD: Interval[],
  B_rem: number,
  W: number,
  L: number,
  upgrades: UpgradeFlags,
  level: 1 | 2 | 3 | 4,
  evalFn: (s: number) => number,
): { state: GeologistSlice; error?: string } {
  const endpoints: number[] = [];
  for (const iv of keptD) {
    if (!endpoints.some((e) => Math.abs(e - iv.x0) < 1e-4)) endpoints.push(iv.x0);
    if (!endpoints.some((e) => Math.abs(e - iv.x1) < 1e-4)) endpoints.push(iv.x1);
  }
  endpoints.sort((a, b) => a - b);

  let budget = B_rem;
  let boreholes = 0;
  const known: KnownPoint[] = [];
  let fBest = Infinity;
  let sBest = endpoints[0] ?? 0;
  let error: string | undefined;

  for (const s of endpoints) {
    const price = boreholePrice(boreholes + 1, keptD, W, upgrades, level);
    if (budget + 1e-9 < price) {
      error = 'Не хватило бюджета на засев концов интервалов';
      break;
    }
    budget = Number((budget - price).toFixed(2));
    boreholes += 1;
    const f = Number(evalFn(s).toFixed(4));
    known.push({ s, f });
    if (f < fBest) {
      fBest = f;
      sBest = s;
    }
  }

  const intervals = computeIntervalsState(known, keptD, L);
  return {
    state: {
      keptD_j: keptD,
      intervals,
      known,
      f_best: fBest,
      s_best: sBest,
      boreholes,
      converged: checkConverged(intervals, fBest),
      B_rem: budget,
    },
    error,
  };
}

export function playerDrill(
  slice: GeologistSlice,
  s: number,
  W: number,
  L: number,
  upgrades: UpgradeFlags,
  level: 1 | 2 | 3 | 4,
  evalFn: (s: number) => number,
): { state: GeologistSlice; error?: string; precisionHit?: boolean } {
  if (!isInsideIntervals(s, slice.keptD_j)) {
    return { state: slice, error: 'Точка вне допустимых интервалов {D_j}' };
  }
  if (slice.known.some((p) => Math.abs(p.s - s) < 1e-5)) {
    return { state: slice, error: 'В этой точке уже есть скважина' };
  }

  const target = nextPiyavskyTarget(slice);
  const hitWindow = target ? Math.max(1.2, (target.b - target.a) * 0.12) : 0;
  const precisionHit = Boolean(target && Math.abs(s - target.xStar) <= hitWindow);
  const rawPrice = boreholePrice(slice.boreholes + 1, slice.keptD_j, W, upgrades, level);
  const price = precisionHit ? Number((rawPrice * 0.8).toFixed(2)) : rawPrice;
  if (slice.B_rem + 1e-9 < price) {
    return { state: slice, error: 'Недостаточно бюджета для бурения скважины' };
  }

  const nextBudget = Number((slice.B_rem - price).toFixed(2));
  const nextBoreholes = slice.boreholes + 1;
  const f = Number(evalFn(s).toFixed(4));
  const nextKnown = [...slice.known, { s: Number(s.toFixed(4)), f }];
  let nextFBest = slice.f_best;
  let nextSBest = slice.s_best;
  if (f < nextFBest) {
    nextFBest = f;
    nextSBest = Number(s.toFixed(4));
  }

  const nextIntervals = computeIntervalsState(nextKnown, slice.keptD_j, L);
  return {
    state: {
      ...slice,
      known: nextKnown,
      intervals: nextIntervals,
      f_best: nextFBest,
      s_best: nextSBest,
      boreholes: nextBoreholes,
      converged: checkConverged(nextIntervals, nextFBest),
      B_rem: nextBudget,
    },
    precisionHit,
  };
}

export function nextPiyavskyTarget(slice: GeologistSlice): IntervalState | null {
  if (slice.intervals.length === 0) return null;
  let best = slice.intervals[0]!;
  for (const iv of slice.intervals) {
    if (iv.R < best.R) best = iv;
  }
  return best;
}

export function solverStep(
  slice: GeologistSlice,
  W: number,
  L: number,
  upgrades: UpgradeFlags,
  level: 1 | 2 | 3 | 4,
  evalFn: (s: number) => number,
): { state: GeologistSlice; stopped: boolean; error?: string } {
  const target = nextPiyavskyTarget(slice);
  if (!target) {
    return { state: { ...slice, converged: true }, stopped: true };
  }
  if (target.R >= slice.f_best - EPS_PIJAVSKY) {
    return { state: { ...slice, converged: true }, stopped: true };
  }

  const res = playerDrill(slice, target.xStar, W, L, upgrades, level, evalFn);
  if (res.error) {
    return { state: res.state, stopped: true, error: res.error };
  }
  return { state: res.state, stopped: false };
}
