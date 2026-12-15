import {
  ECON,
  UPGRADE_COST,
  canBuyUpgrade,
  cartographerStep as refineCells,
  cellsToIntervals,
  computeReward,
  generateOrder,
  initialCells,
  levelForXP,
  seedEndpoints,
  stepPijavsky,
  validate,
} from '../core';
import type {
  GameState,
  Interval,
  Tier,
  UpgradeFlags,
} from '../core';
import { createStore } from './store';

function initialState(): GameState {
  return {
    screen: 'WORKSHOP',
    credits: 100,
    xp: 0,
    level: 1,
    upgrades: {
      cartographer_free_step: false,
      validation_retry: false,
    },
    tier: 1,
    orderIndex: 0,
    order: null,
    activeCells: [],
    nSteps: 0,
    B_rem: 0,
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
  };
}

export const store = createStore<GameState>(initialState());

export const actions = {
  startOrder(tier: Tier): void {
    store.set((state) => ({
      tier,
      order: generateOrder(tier, 42 + tier * 1000 + state.orderIndex),
      screen: 'ORDER_CARD',
    }));
  },

  cancelOrder(): void {
    store.set({ order: null, screen: 'WORKSHOP' });
  },

  acceptOrder(): void {
    store.set((state) => {
      const order = state.order;
      if (order === null) {
        return {};
      }
      return {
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
        screen: 'CARTOGRAPHER',
      };
    });
  },

  cartographerStep(): void {
    store.set((state) => {
      const order = state.order;
      if (order === null) {
        return {};
      }
      const cost =
        state.upgrades.cartographer_free_step && state.nSteps === 0
          ? 0
          : ECON.C_MAP;
      if (state.B_rem < cost) {
        return {};
      }

      const activeCells = refineCells(
        state.activeCells,
        order.W,
        order.phi,
        order.zone,
        order.g0,
      );
      return {
        activeCells,
        D_j: cellsToIntervals(activeCells),
        nSteps: state.nSteps + 1,
        B_rem: state.B_rem - cost,
      };
    });
  },

  stopCartographer(): void {
    store.set({ screen: 'PRUNE' });
  },

  confirmPrune(kept: Interval[]): void {
    store.set({
      keptD_j: kept.map((interval) => ({ ...interval })),
      screen: 'GEOLOGIST',
    });
  },

  geologistSeed(): void {
    store.set((state) => {
      const order = state.order;
      if (order === null || state.keptD_j.length === 0) {
        return {};
      }
      const result = seedEndpoints(
        state.keptD_j,
        order.f_control_points,
        state.B_rem,
        order.W,
      );
      return {
        known: result.known,
        intervals: result.intervals,
        B_rem: result.B_rem,
        f_best: result.f_best,
        x_best: result.x_best,
        boreholes: result.boreholes,
      };
    });
  },

  geologistBore(): void {
    store.set((state) => {
      const order = state.order;
      if (order === null) {
        return {};
      }
      const result = stepPijavsky(
        {
          known: state.known,
          intervals: state.intervals,
          B_rem: state.B_rem,
          f_best: state.f_best,
          x_best: state.x_best,
          boreholes: state.boreholes,
          converged: state.converged,
        },
        order.f_control_points,
        order.L,
        order.W,
        ECON.EPS,
      );
      return {
        known: result.known,
        intervals: result.intervals,
        B_rem: result.B_rem,
        f_best: result.f_best,
        x_best: result.x_best,
        boreholes: result.boreholes,
        converged: result.converged,
      };
    });
  },

  continueGeologist(): void {
    store.set({ converged: false });
  },

  stopGeologist(): void {
    store.set((state) => {
      const order = state.order;
      if (order === null) {
        return {};
      }
      const validation = validate({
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
      return { validation, screen: 'VALIDATION' };
    });
  },

  finishResult(): void {
    store.set((state) => {
      const order = state.order;
      const validation = state.validation;
      if (order === null || validation === null) {
        return {};
      }
      const fail = !validation.allPass;
      const reward = computeReward(order.R_fixed, state.B_rem, order.F, fail);
      const xp = state.xp + (fail ? 20 : 100);
      const level = levelForXP(xp);
      return {
        xp,
        credits: state.credits + reward,
        level,
        tier: level,
        orderIndex: state.orderIndex + 1,
        lastReward: reward,
        screen: 'RESULT',
      };
    });
  },

  goWorkshop(): void {
    store.set({
      screen: 'WORKSHOP',
      order: null,
      activeCells: [],
      nSteps: 0,
      B_rem: 0,
      D_j: [],
      keptD_j: [],
      intervals: [],
      known: [],
      f_best: Number.POSITIVE_INFINITY,
      x_best: 0,
      boreholes: 0,
      converged: false,
      validation: null,
    });
  },

  buyUpgrade(key: keyof UpgradeFlags): void {
    store.set((state) => {
      if (
        !canBuyUpgrade(key, state.level, state.credits, state.upgrades)
      ) {
        return {};
      }
      return {
        credits: state.credits - UPGRADE_COST[key],
        upgrades: { ...state.upgrades, [key]: true },
      };
    });
  },
};
