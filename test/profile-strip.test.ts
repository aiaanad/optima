import { describe, expect, it } from 'vitest';
import { generateOrder, initialCells } from '../src/core';
import type { GameState } from '../src/core';
import { profileStrip } from '../src/ui/components/ProfileStrip';

function state(overrides: Partial<GameState> = {}): GameState {
  const order = generateOrder(1, 42);
  return {
    screen: 'CARTOGRAPHER',
    credits: 100,
    xp: 0,
    level: 1,
    upgrades: {
      cartographer_free_step: false,
      validation_retry: false,
    },
    tier: 1,
    orderIndex: 0,
    order,
    activeCells: initialCells(64, order.W),
    nSteps: 0,
    B_rem: order.B,
    D_j: [],
    keptD_j: [],
    intervals: [],
    known: [],
    f_best: Number.POSITIVE_INFINITY,
    x_best: 0,
    boreholes: 0,
    converged: false,
    validation: null,
    lastReward: 0,
    ...overrides,
  };
}

describe('cartographer profile strip', () => {
  it('labels the full territory overview and plot axes before narrowing', () => {
    const svg = profileStrip(state(), 'map');

    expect(svg).toContain('Обзор всей территории [0, 100]');
    expect(svg).toContain('Координата x');
    expect(svg).toContain('>0</text>');
    expect(svg).toContain('>50</text>');
    expect(svg).toContain('>100</text>');
  });

  it('zooms the plot to selected intervals and labels the zoom coordinates', () => {
    const svg = profileStrip(
      state({ D_j: [{ x0: 40, x1: 60 }] }),
      'map',
    );

    expect(svg).toContain('увеличенный участок от 37 до 63');
    expect(svg).toContain('>37</text>');
    expect(svg).toContain('>50</text>');
    expect(svg).toContain('>63</text>');
    expect(svg).toContain('Обзор всей территории [0, 100]');
  });
});
