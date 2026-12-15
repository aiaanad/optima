import { describe, expect, it } from 'vitest';
import {
  cartographerStep,
  cellsToIntervals,
  generateOrder,
  initialCells,
  price,
  seedEndpoints,
  stepPijavsky,
  validate,
} from '../src/core';
import type { GeologistState } from '../src/core';

function completeGreedyOrder(seed: number): boolean {
  const order = generateOrder(1, seed);
  let active = initialCells(64, order.W);
  let remaining = order.B;
  for (let step = 0; step < 3; step += 1) {
    active = cartographerStep(
      active,
      order.W,
      order.phi,
      order.zone,
      order.g0,
    );
    remaining -= 5;
  }

  const kept = cellsToIntervals(active);
  expect(
    kept.some(
      (interval) => interval.x0 <= order.x_true && order.x_true <= interval.x1,
    ),
  ).toBe(true);

  const initialized = seedEndpoints(
    kept,
    order.f_control_points,
    remaining,
    order.W,
  );
  let state: GeologistState = { ...initialized, converged: false };
  for (let attempt = 0; attempt < 20 && !state.converged; attempt += 1) {
    const sumWidth = state.intervals.reduce(
      (sum, interval) => sum + interval.b - interval.a,
      0,
    );
    const nextCost = price(state.boreholes + 1, sumWidth, order.W);
    if (state.B_rem - nextCost < order.F) {
      break;
    }
    state = stepPijavsky(
      state,
      order.f_control_points,
      order.L,
      order.W,
      0.5,
    );
  }

  const result = validate({
    B_rem: state.B_rem,
    F: order.F,
    x_best: state.x_best,
    f_best: state.f_best,
    W: order.W,
    tol: order.tol,
    x_true: order.x_true,
    f_min: order.f_min,
    L: order.L,
    control: order.f_control_points,
    zone: order.zone,
    g0: order.g0,
    phi: order.phi,
  });
  return result.allPass;
}

describe('tier-one playable route', () => {
  it('can validate the first two deterministic orders', () => {
    expect(completeGreedyOrder(1042)).toBe(true);
    expect(completeGreedyOrder(1043)).toBe(true);
  });
});
