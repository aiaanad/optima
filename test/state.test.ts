import { describe, expect, it } from 'vitest';
import {
  actions,
  MAX_CARTOGRAPHER_STEPS,
  store,
} from '../src/state/gameState';

describe('game state actions', () => {
  it('allows six Cartographer steps and ignores a seventh', () => {
    actions.startOrder(1);
    actions.acceptOrder();
    const initialCartographerState = store.get();

    actions.stopCartographer();

    expect(store.get()).toEqual(initialCartographerState);

    for (let step = 0; step < MAX_CARTOGRAPHER_STEPS; step += 1) {
      actions.cartographerStep();
    }

    const stateAtLimit = store.get();
    expect(stateAtLimit.nSteps).toBe(MAX_CARTOGRAPHER_STEPS);

    actions.cartographerStep();

    expect(store.get()).toEqual(stateAtLimit);
    actions.goWorkshop();
  });
});
