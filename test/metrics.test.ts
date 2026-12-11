import { describe, expect, it } from 'vitest';
import {
  cartographerStep, cellsToIntervals, coneR, generateOrder, initialCells,
  mulberry32, price, seedEndpoints, soilValue, stepPijavsky, validate,
} from '../src/core';
import type { GeologistState, Order } from '../src/core';

const RUNS = 200;
const MAP_COST = 5;
const MAP_LIMIT = 20;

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

function stateFromSeed(seed: ReturnType<typeof seedEndpoints>): GeologistState {
  return { ...seed, converged: false };
}

function finish(order: Order, state: GeologistState, nSteps: number, pruned: boolean): SimResult {
  const validation = validate({ ...state, ...order, control: order.f_control_points });
  return {
    success: validation.allPass, nSteps, boreholes: state.boreholes, pruned,
    converged: state.converged, bRemMinusF: state.B_rem - order.F,
    failBudget: !validation.budget.pass, failAccuracy: !validation.accuracy.pass,
  };
}

function nextBoreCost(state: GeologistState, W: number): number {
  const sumWidth = state.intervals.reduce((sum, interval) => sum + interval.b - interval.a, 0);
  return price(state.boreholes + 1, sumWidth, W);
}

function randomBore(state: GeologistState, order: Order, random: () => number): GeologistState {
  if (!state.intervals.length) return { ...state, converged: true };
  const risks = state.intervals.map((interval) => ({
    interval, risk: coneR(interval.a, interval.b, interval.fa, interval.fb, order.L),
  }));
  const lowest = Math.min(...risks.map(({ risk }) => risk));
  if (lowest >= state.f_best - 1e-9) return { ...state, converged: true };
  const selectedIndex = risks.findIndex(({ risk }) => risk === lowest);
  const selected = state.intervals[selectedIndex];
  if (!selected) return { ...state, converged: true };
  const cost = nextBoreCost(state, order.W);
  if (state.B_rem < cost) return state;

  const x = selected.a + random() * (selected.b - selected.a);
  const f = soilValue(order.f_control_points, x);
  return {
    ...state,
    known: [...state.known, { x, y: f }],
    intervals: state.intervals.flatMap((interval, index) => index !== selectedIndex ? [interval] : [
      { a: selected.a, b: x, fa: selected.fa, fb: f },
      { a: x, b: selected.b, fa: f, fb: selected.fb },
    ]),
    B_rem: state.B_rem - cost,
    f_best: f < state.f_best ? f : state.f_best,
    x_best: f < state.f_best ? x : state.x_best,
    boreholes: state.boreholes + 1,
  };
}

function runGreedy(seed: number): SimResult {
  const order = generateOrder(1, seed);
  let cells = initialCells(64, order.W);
  let B_rem = order.B;
  let nSteps = 0;
  let D_j = cellsToIntervals([]);
  while (B_rem >= MAP_COST && nSteps < MAP_LIMIT) {
    cells = cartographerStep(cells, order.W, order.phi, order.zone, order.g0);
    D_j = cellsToIntervals(cells);
    B_rem -= MAP_COST;
    nSteps++;
    // Remaining map steps only exhaust the budget; after that drilling cannot run.
    if (nSteps === 1) {
      const skipped = Math.min(MAP_LIMIT - nSteps, Math.floor(B_rem / MAP_COST));
      nSteps += skipped;
      B_rem -= skipped * MAP_COST;
      break;
    }
  }
  let state = stateFromSeed(seedEndpoints(D_j, order.f_control_points, B_rem, order.W));
  while (!state.converged && state.B_rem >= nextBoreCost(state, order.W)) {
    const next = stepPijavsky(state, order.f_control_points, order.L, order.W, 1e-9);
    if (next === state) break;
    state = next;
    if (state.converged) break;
  }
  return finish(order, state, nSteps, false);
}

function runRandom(seed: number): SimResult {
  const order = generateOrder(1, seed);
  const random = mulberry32(seed);
  let cells = initialCells(64, order.W);
  let B_rem = order.B;
  let nSteps = 0;
  let D_j = cellsToIntervals([]);
  while (B_rem >= MAP_COST && nSteps < MAP_LIMIT && random() < 0.5) {
    cells = cartographerStep(cells, order.W, order.phi, order.zone, order.g0);
    D_j = cellsToIntervals(cells);
    B_rem -= MAP_COST;
    nSteps++;
  }
  const kept = D_j.filter(() => random() < 0.7);
  const pruned = kept.length > 0 && kept.length < D_j.length;
  let state = stateFromSeed(seedEndpoints(kept, order.f_control_points, B_rem, order.W));
  for (let step = 0; step < 10 && !state.converged; step++) {
    const next = randomBore(state, order, random);
    if (next === state) break;
    state = next;
  }
  return finish(order, state, nSteps, pruned);
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

describe('200-seed tier-one strategy metrics', () => {
  const greedy = Array.from({ length: RUNS }, (_, index) => runGreedy(index + 1));
  const random = Array.from({ length: RUNS }, (_, index) => runRandom(index + 1));
  const successfulGreedy = greedy.filter(({ success }) => success);
  const allRuns = [...greedy, ...random];
  const convergedRatio = successfulGreedy.length
    ? successfulGreedy.filter(({ converged }) => converged).length / successfulGreedy.length
    : Number.NaN;
  const savings = successfulGreedy.length
    ? average(successfulGreedy.map(({ bRemMinusF }) => bRemMinusF))
    : Number.NaN;
  const metrics = [
    { name: 'successGreedy / 200', value: successfulGreedy.length / RUNS, gate: '> 0.70', pass: successfulGreedy.length / RUNS > 0.7 },
    { name: 'successRandom / 200', value: random.filter(({ success }) => success).length / RUNS, gate: '< 0.20', pass: random.filter(({ success }) => success).length / RUNS < 0.2 },
    { name: 'converged among successful greedy', value: convergedRatio, gate: '> 0.80', pass: convergedRatio > 0.8 },
    { name: 'avgNSteps (greedy)', value: average(greedy.map(({ nSteps }) => nSteps)), gate: '[2, 4]', pass: average(greedy.map(({ nSteps }) => nSteps)) >= 2 && average(greedy.map(({ nSteps }) => nSteps)) <= 4 },
    { name: 'avgBoreholes (greedy)', value: average(greedy.map(({ boreholes }) => boreholes)), gate: '[4, 8]', pass: average(greedy.map(({ boreholes }) => boreholes)) >= 4 && average(greedy.map(({ boreholes }) => boreholes)) <= 8 },
    { name: 'pruneRate (random)', value: random.filter(({ pruned }) => pruned).length / RUNS, gate: '> 0.30', pass: random.filter(({ pruned }) => pruned).length / RUNS > 0.3 },
    { name: 'avgSavings (successful greedy)', value: savings, gate: '[0, 15]', pass: savings >= 0 && savings <= 15 },
    { name: 'failBudgetShare (400 runs)', value: allRuns.filter(({ failBudget }) => failBudget).length / allRuns.length, gate: '[0.20, 0.40]', pass: allRuns.filter(({ failBudget }) => failBudget).length / allRuns.length >= 0.2 && allRuns.filter(({ failBudget }) => failBudget).length / allRuns.length <= 0.4 },
    { name: 'failAccuracyShare (400 runs)', value: allRuns.filter(({ failAccuracy }) => failAccuracy).length / allRuns.length, gate: '[0.20, 0.40]', pass: allRuns.filter(({ failAccuracy }) => failAccuracy).length / allRuns.length >= 0.2 && allRuns.filter(({ failAccuracy }) => failAccuracy).length / allRuns.length <= 0.4 },
  ];

  console.info('METRICS\n' + metrics.map(({ name, value, gate, pass }) =>
    `${name}: ${Number.isFinite(value) ? value.toFixed(3) : 'N/A'} | ${gate} | ${pass ? 'pass' : 'fail'}`,
  ).join('\n'));

  for (const metric of metrics) {
    it(metric.name, () => {
      expect(metric.pass, `${metric.name}: ${Number.isFinite(metric.value) ? metric.value.toFixed(3) : 'N/A'}, gate ${metric.gate}`).toBe(true);
    });
  }
});
