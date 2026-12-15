import { describe, expect, it } from 'vitest';
import {
  coneR,
  price,
  seedEndpoints,
  stepPijavsky,
  type GeologistState,
} from '../src/core/geologist';

const control = [
  { x: 0, y: 20 },
  { x: 50, y: 10 },
  { x: 100, y: 20 },
];

describe('geologist', () => {
  it('calculates borehole price and cone lower estimate', () => {
    expect(price(1, 0, 100)).toBe(11);
    expect(coneR(0, 10, 100, 100, 1)).toBe(95);
  });

  it('seeds both endpoints and charges two sequential prices', () => {
    const result = seedEndpoints([{ x0: 0, x1: 100 }], control, 100, 100);

    expect(result.known).toEqual([
      { x: 0, y: 20 },
      { x: 100, y: 20 },
    ]);
    expect(result.intervals).toEqual([{ a: 0, b: 100, fa: 20, fb: 20 }]);
    expect(result.B_rem).toBeCloseTo(72.4, 9);
    expect(result.boreholes).toBe(2);
    expect(result.error).toBeUndefined();
  });

  it('returns a budget error when it cannot seed all endpoints', () => {
    const result = seedEndpoints([{ x0: 0, x1: 100 }], control, 20, 100);

    expect(result.error).toBe('budget');
    expect(result.known).toHaveLength(1);
    expect(result.intervals).toHaveLength(0);
  });

  it('samples the midpoint when interval endpoint values are equal', () => {
    const state: GeologistState = {
      known: [
        { x: 0, y: 20 },
        { x: 100, y: 20 },
      ],
      intervals: [{ a: 0, b: 100, fa: 20, fb: 20 }],
      B_rem: 100,
      f_best: 20,
      x_best: 0,
      boreholes: 2,
      converged: false,
    };

    const next = stepPijavsky(state, control, 1, 100, 0.5);

    expect(next.known[2]).toEqual({ x: 50, y: 10 });
    expect(next.intervals).toEqual([
      { a: 0, b: 50, fa: 20, fb: 10 },
      { a: 50, b: 100, fa: 10, fb: 20 },
    ]);
    expect(next.f_best).toBe(10);
    expect(next.x_best).toBe(50);
  });

  it('converges when all cone estimates meet the stopping threshold', () => {
    const state: GeologistState = {
      known: [],
      intervals: [{ a: 0, b: 100, fa: 20, fb: 20 }],
      B_rem: 100,
      f_best: 20,
      x_best: 50,
      boreholes: 2,
      converged: false,
    };

    expect(stepPijavsky(state, control, 0.01, 100, 0.5).converged).toBe(true);
  });

  it('marks an empty interval set as converged', () => {
    const state: GeologistState = {
      known: [],
      intervals: [],
      B_rem: 100,
      f_best: 10,
      x_best: 50,
      boreholes: 0,
      converged: false,
    };

    expect(stepPijavsky(state, control, 1, 100, 0.5).converged).toBe(true);
  });

  it('returns the original state unchanged when the next borehole is unaffordable', () => {
    const state: GeologistState = {
      known: [
        { x: 0, y: 20 },
        { x: 100, y: 20 },
      ],
      intervals: [{ a: 0, b: 100, fa: 20, fb: 20 }],
      B_rem: 0,
      f_best: 20,
      x_best: 0,
      boreholes: 2,
      converged: false,
    };

    expect(stepPijavsky(state, control, 1, 100, 0.5)).toBe(state);
  });
});
