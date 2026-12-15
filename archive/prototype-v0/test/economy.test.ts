import { describe, expect, it } from 'vitest';
import { computeReward, ECON } from '../src/core/economy';
import { generateOrder, TIER_PARAMS } from '../src/core/orders';

describe('economy and orders', () => {
  it('uses the documented tier-one order parameters and creates 17 controls', () => {
    const order = generateOrder(1, 42);

    expect(order.B).toBe(100);
    expect(order.F).toBe(30);
    expect(order.R_fixed).toBe(150);
    expect(order.f_control_points).toHaveLength(17);
    expect(order.id).toBe('t1-42');
    expect(TIER_PARAMS[2].zone).toEqual({ left: 15, right: 85 });
  });

  it('generates identical orders for the same tier and seed', () => {
    expect(generateOrder(2, 42)).toEqual(generateOrder(2, 42));
  });

  it('calculates success and failure rewards from economy constants', () => {
    expect(computeReward(150, 40, 30, false)).toBe(155);
    expect(computeReward(150, 0, 30, true)).toBe(-30);
    expect(ECON.START_CREDITS).toBe(100);
  });
});
