import type { UpgradeFlags } from './types';

export const UPGRADE_COST: Record<keyof UpgradeFlags, number> = {
  cartographer_free_step: 100,
  validation_retry: 150,
};

export const UPGRADE_REQ_LEVEL: Record<keyof UpgradeFlags, 1 | 2 | 3> = {
  cartographer_free_step: 2,
  validation_retry: 3,
};

export function levelForXP(xp: number): 1 | 2 | 3 {
  if (xp < 200) {
    return 1;
  }
  if (xp < 500) {
    return 2;
  }
  return 3;
}

export function slotsForLevel(level: 1 | 2 | 3): number {
  return level;
}

export function canBuyUpgrade(
  key: keyof UpgradeFlags,
  level: number,
  credits: number,
  owned: UpgradeFlags,
): boolean {
  return (
    !owned[key] &&
    level >= UPGRADE_REQ_LEVEL[key] &&
    credits >= UPGRADE_COST[key]
  );
}
