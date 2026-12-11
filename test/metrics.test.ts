import { describe, it, expect } from 'vitest';
import {
  generateOrder, initialCells, cartographerStep, cellsToIntervals,
  seedEndpoints, stepPijavsky, price, coneR, soilValue, validate, mulberry32,
} from '../src/core';
import type { Interval, GeologistState } from '../src/core';

const RUNS = 200;
const MAP_COST = 5;

interface SimResult {
  success: boolean;
  nSteps: number;
  boreholes: number;
  pruned: boolean;
  converged: boolean;
  bRemMinusF: number;
  failBudget: boolean;
  failAccuracy: boolean;
}

interface Metric {
  name: string;
  value: number;
  gate: string;
  pass: boolean;
}

function stateFromSeed(seed: ReturnType<typeof seedEndpoints>): GeologistState {
  return {
    known: seed.known, intervals: seed.intervals, B_rem: seed.B_rem,
    f_best: seed.f_best, x_best: seed.x_best, boreholes: seed.boreholes,
    converged: false,
  };
}

function nextPrice(state: GeologistState, W: number): number {
  const sumW = state.intervals.reduce((sum, interval) => sum + interval.b - interval.a, 0);
  return price(state.boreholes + 1, sumW, W);
}

function finish(
  order: ReturnType<typeof generateOrder>,
  state: GeologistState,
  nSteps: number,
  pruned: boolean,
): SimResult {
  const result = validate({
    B_rem: state.B_rem, F: order.F, x_best: state.x_best, f_best: state.f_best,
    W: order.W, tol: order.tol, x_true: order.x_true, f_min: order.f_min,
    L: order.L, control: order.f_control_points, zone: order.zone,
    g0: order.g0, phi: order.phi,
  });
  return {
    success: result.allPass, nSteps, boreholes: state.boreholes, pruned,
    converged: state.converged, bRemMinusF: state.B_rem - order.F,
    failBudget: !result.budget.pass, failAccuracy: !result.accuracy.pass,
  };
}

function runGreedy(seed: number): SimResult {
  const order = generateOrder(1, seed);
  const W = order.W;
  let cells = initialCells(64, W);
  let B_rem = order.B;
  let nSteps = 0;
  let D_j: Interval[] = [];

  while (nSteps < 3 && B_rem >= MAP_COST) {
    cells = cartographerStep(cells, W, order.phi, order.zone, order.g0);
    D_j = cellsToIntervals(cells);
    B_rem -= MAP_COST;
    nSteps++;
  }

  const seedResult = seedEndpoints(D_j, order.f_control_points, B_rem, W);
  let state = stateFromSeed(seedResult);
  let guard = 0;
  while (!state.converged && guard++ < 50) {
    if (state.B_rem < nextPrice(state, W)) break;
    const next = stepPijavsky(state, order.f_control_points, order.L, W, 0.5);
    if (next.boreholes === state.boreholes) break;
    state = next;
  }
  return finish(order, state, nSteps, false);
}

function runRandom(seed: number): SimResult {
  const rng = mulberry32(seed * 1000 + 7);
  const order = generateOrder(1, seed);
  const W = order.W;
  let cells = initialCells(64, W);
  let B_rem = order.B;
  let nSteps = 0;
  let D_j: Interval[] = [];

  while (nSteps < 4 && B_rem >= MAP_COST) {
    if (rng() >= 0.5) break;
    cells = cartographerStep(cells, W, order.phi, order.zone, order.g0);
    D_j = cellsToIntervals(cells);
    B_rem -= MAP_COST;
    nSteps++;
  }

  const kept: Interval[] = [];
  let pruned = false;
  for (const interval of D_j) {
    if (rng() < 0.7) kept.push(interval);
    else pruned = true;
  }
  const firstInterval = D_j[0];
  if (kept.length === 0 && firstInterval) {
    kept.push(firstInterval);
    pruned = true;
  }

  const seedResult = seedEndpoints(kept, order.f_control_points, B_rem, W);
  let state = stateFromSeed(seedResult);
  let guard = 0;
  while (!state.converged && guard++ < 10) {
    if (state.intervals.length === 0) break;
    let Rmin = Number.POSITIVE_INFINITY;
    let selectedIndex = -1;
    for (let i = 0; i < state.intervals.length; i++) {
      const interval = state.intervals[i];
      if (!interval) continue;
      const risk = coneR(interval.a, interval.b, interval.fa, interval.fb, order.L);
      if (risk < Rmin) {
        Rmin = risk;
        selectedIndex = i;
      }
    }
    if (Rmin >= state.f_best - 0.5) {
      state = { ...state, converged: true };
      break;
    }
    const interval = state.intervals[selectedIndex];
    if (!interval) break;
    const x = interval.a + rng() * (interval.b - interval.a);
    const y = soilValue(order.f_control_points, x);
    const cost = nextPrice(state, W);
    if (state.B_rem < cost) break;
    const intervals = [...state.intervals];
    intervals.splice(selectedIndex, 1);
    intervals.push(
      { a: interval.a, b: x, fa: interval.fa, fb: y },
      { a: x, b: interval.b, fa: y, fb: interval.fb },
    );
    state = {
      ...state,
      known: [...state.known, { x, y }],
      intervals,
      B_rem: state.B_rem - cost,
      f_best: Math.min(state.f_best, y),
      x_best: y < state.f_best ? x : state.x_best,
      boreholes: state.boreholes + 1,
      converged: false,
    };
  }
  return finish(order, state, nSteps, pruned);
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

describe('200-seed tier-one strategy metrics', () => {
  const greedy = Array.from({ length: RUNS }, (_, index) => runGreedy(index + 1));
  const random = Array.from({ length: RUNS }, (_, index) => runRandom(index + 1));
  const successfulGreedy = greedy.filter((result) => result.success);
  const all = [...greedy, ...random];
  const successGreedy = successfulGreedy.length / RUNS;
  const successRandom = random.filter((result) => result.success).length / RUNS;
  const convergedAmongSuccess = successfulGreedy.length
    ? successfulGreedy.filter((result) => result.converged).length / successfulGreedy.length
    : 0;
  const avgNSteps = average(greedy.map((result) => result.nSteps));
  const avgBoreholes = average(greedy.map((result) => result.boreholes));
  const pruneRate = random.filter((result) => result.pruned).length / RUNS;
  const avgSavings = successfulGreedy.length
    ? average(successfulGreedy.map((result) => result.bRemMinusF))
    : 0;
  const failBudgetShare = all.filter((result) => result.failBudget).length / all.length;
  const failAccuracyShare = all.filter((result) => result.failAccuracy).length / all.length;
  const metrics: Metric[] = [
    { name: 'successGreedy', value: successGreedy, gate: '> 0.70', pass: successGreedy > 0.7 },
    { name: 'successRandom', value: successRandom, gate: '< 0.20', pass: successRandom < 0.2 },
    { name: 'convergedAmongSucc', value: convergedAmongSuccess, gate: '> 0.80', pass: convergedAmongSuccess > 0.8 },
    { name: 'avgNSteps', value: avgNSteps, gate: '[2, 4]', pass: avgNSteps >= 2 && avgNSteps <= 4 },
    { name: 'avgBoreholes', value: avgBoreholes, gate: '[4, 8]', pass: avgBoreholes >= 4 && avgBoreholes <= 8 },
    { name: 'pruneRate', value: pruneRate, gate: '> 0.30', pass: pruneRate > 0.3 },
    { name: 'avgSavings', value: avgSavings, gate: '[0, 15]', pass: avgSavings >= 0 && avgSavings <= 15 },
    { name: 'failBudgetShare', value: failBudgetShare, gate: '[0.20, 0.40]', pass: failBudgetShare >= 0.2 && failBudgetShare <= 0.4 },
    { name: 'failAccuracyShare', value: failAccuracyShare, gate: '[0.20, 0.40]', pass: failAccuracyShare >= 0.2 && failAccuracyShare <= 0.4 },
  ];

  console.info('METRICS\n' + metrics.map(({ name, value, gate, pass }) =>
    `${name}: ${value.toFixed(3)} | ${gate} | ${pass ? 'pass' : 'fail'}`,
  ).join('\n'));

  for (const metric of metrics) {
    it(metric.name, () => {
      expect(metric.pass, `${metric.name}: ${metric.value.toFixed(3)}, gate ${metric.gate}`).toBe(true);
    });
  }
});
