import { describe, expect, it } from 'vitest';
import {
  canBuyUpgrade,
  levelForXP,
  slotsForLevel,
  UPGRADE_COST,
} from '../src/core/progression';
import type { UpgradeFlags } from '../src/core/types';

const noneOwned: UpgradeFlags = {
  cartographer_free_step: false,
  validation_retry: false,
};

describe('progression', () => {
  it('maps XP thresholds to levels and slots', () => {
    expect(levelForXP(0)).toBe(1);
    expect(levelForXP(200)).toBe(2);
    expect(levelForXP(500)).toBe(3);
    expect(slotsForLevel(3)).toBe(3);
  });

  it('requires level, credits, and an unowned flag to buy an upgrade', () => {
    expect(
      canBuyUpgrade('cartographer_free_step', 1, 100, noneOwned),
    ).toBe(false);
    expect(
      canBuyUpgrade('cartographer_free_step', 2, 100, noneOwned),
    ).toBe(true);
    expect(UPGRADE_COST.validation_retry).toBe(150);
    expect(
      canBuyUpgrade(
        'cartographer_free_step',
        3,
        100,
        { ...noneOwned, cartographer_free_step: true },
      ),
    ).toBe(false);
  });
});
