import type { OptimaVersion, Tier } from './types';

export function computeLevel(xp: number): 1 | 2 | 3 | 4 {
  if (xp >= 900) return 4;
  if (xp >= 500) return 3;
  if (xp >= 200) return 2;
  return 1;
}

export function computeOptimaVersion(level: 1 | 2 | 3 | 4): OptimaVersion {
  if (level === 4) return 'v3.0';
  if (level === 3) return 'v2.0';
  if (level === 2) return 'v1.0';
  return 'v0.1';
}

export function orderSlotsForLevel(level: 1 | 2 | 3 | 4): number {
  if (level >= 3) return 3;
  if (level === 2) return 2;
  return 1;
}

export function nextLevelThreshold(level: 1 | 2 | 3 | 4): number | null {
  if (level === 1) return 200;
  if (level === 2) return 500;
  if (level === 3) return 900;
  return null;
}

export function computeXpGain(
  tier: Tier,
  allPass: boolean,
  bestEnergy: number,
  targetEnergy: number,
): number {
  if (!allPass) return 25;
  const effBonus = bestEnergy <= targetEnergy - 12 ? 25 : 0;
  return 100 + (tier - 1) * 30 + effBonus;
}
