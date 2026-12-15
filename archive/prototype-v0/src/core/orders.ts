import { buildSoil } from './soil';
import type { Order, Tier } from './types';

export interface OrderParams {
  B: number;
  F: number;
  R_fixed: number;
  tol: number;
  zone: { left: number; right: number };
  g0: number;
  phi: number;
  psi: number;
}

export const TIER_PARAMS: Record<Tier, OrderParams> = {
  1: {
    B: 100,
    F: 30,
    R_fixed: 150,
    tol: 0.15,
    zone: { left: 20, right: 80 },
    g0: 60,
    phi: 0,
    psi: 0,
  },
  2: {
    B: 120,
    F: 35,
    R_fixed: 200,
    tol: 0.1,
    zone: { left: 15, right: 85 },
    g0: 65,
    phi: Math.PI / 3,
    psi: Math.PI / 4,
  },
  3: {
    B: 140,
    F: 40,
    R_fixed: 260,
    tol: 0.05,
    zone: { left: 10, right: 90 },
    g0: 70,
    phi: Math.PI / 2,
    psi: Math.PI / 2,
  },
};

export function generateOrder(tier: Tier, seed: number, W = 100): Order {
  const params = TIER_PARAMS[tier];
  const soil = buildSoil(seed, tier, W);

  return {
    id: `t${tier}-${seed}`,
    tier,
    W,
    ...params,
    f_control_points: soil.control,
    L: soil.L,
    x_true: soil.x_true,
    f_min: soil.f_min,
  };
}
