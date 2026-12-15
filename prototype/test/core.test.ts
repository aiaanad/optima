import { describe, expect, it } from 'vitest';
import {
  C_ROCK_HIT,
  addAcoBeacon,
  analyzeTerraceLayout,
  annealStep,
  applyCreditsDelta,
  boreholePrice,
  buildInitialCells,
  buyUpgrade,
  computeIntervalsState,
  computeLevel,
  computeOptimaVersion,
  createRng,
  defaultUpgrades,
  evaluateProfileAlongCurve,
  generateOrderPair,
  generateTerrain,
  initAco,
  initAnnealing,
  playerDrill,
  playerNarrow,
  probeCell,
  seedEndpoints,
  solverAnneal,
  solverStep,
  stepAco,
  toggleModuleLock,
  unrollPathTo1D,
} from '../src/core';
import { getUiSnapshot, createInitialGameState } from '../src/state/gameState';
import { GameStore } from '../src/state/store';

describe('rng', () => {
  it('is deterministic for same seed and differs across seeds', () => {
    const a = createRng(42);
    const b = createRng(42);
    const c = createRng(43);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(a()).not.toBe(c());
  });
});

describe('terrain & feasibility', () => {
  it('guarantees passable corridor and global minimum inside valid region across 50 seeds', () => {
    for (let s = 1; s <= 50; s += 1) {
      const { truth, sourceCellId } = generateTerrain(s, 1, { left: 25, right: 95 }, 58);
      expect(truth.corridorCellIds[0]).toBe(sourceCellId);
      expect(truth.f_min).toBe(10);
      const cells = buildInitialCells(truth, sourceCellId, 58);
      const padCell = cells.find((c) => !c.rock && c.x0 <= truth.guaranteedPad.x && truth.guaranteedPad.x <= c.x1 && c.y0 <= truth.guaranteedPad.y && truth.guaranteedPad.y <= c.y1);
      expect(padCell).toBeDefined();
      const probed = probeCell(cells, truth, padCell!.id, 58);
      const pCell = probed.find((c) => c.id === padCell!.id)!;
      expect(pCell.suitability).toBeGreaterThanOrEqual(58);
    }
  });
});

describe('cartographer & aco', () => {
  it('keeps disconnected subregions without collapsing to a bounding box', () => {
    const { truth, sourceCellId } = generateTerrain(7, 1, { left: 25, right: 95 }, 58);
    const cells = buildInitialCells(truth, sourceCellId, 58);
    const topLeft = cells.find((c) => !c.rock && c.y0 < 15 && c.x0 < 20)!;
    const botRight = cells.find((c) => !c.rock && c.y0 > 75 && c.x0 > 75)!;
    const narrowed = playerNarrow(cells, [topLeft.id, botRight.id], 4, truth, 58);
    expect(narrowed.length).toBe(8); // 2 kept cells * 4 children each
    const hasMiddle = narrowed.some((c) => c.x0 >= 30 && c.x1 <= 65 && c.y0 >= 30 && c.y1 <= 65);
    expect(hasMiddle).toBe(false);
  });

  it('finds valid ACO path on 50 seeds and unrolls 2D to 1D', () => {
    for (let s = 1; s <= 50; s += 1) {
      const { truth, sourceCellId } = generateTerrain(s, 1, { left: 25, right: 95 }, 58);
      const cells = buildInitialCells(truth, sourceCellId, 58);
      const pad = cells.find(
        (c) =>
          !c.rock &&
          c.x0 <= truth.guaranteedPad.x &&
          truth.guaranteedPad.x <= c.x1 &&
          c.y0 <= truth.guaranteedPad.y &&
          truth.guaranteedPad.y <= c.y1,
      )!;
      let aco = initAco(cells, truth, sourceCellId, pad.id);
      aco = addAcoBeacon(aco, pad.id, 2);
      aco = stepAco(aco, cells, truth, sourceCellId, pad.id, createRng(s), 8);
      expect(aco.bestPathPoints.length).toBeGreaterThanOrEqual(2);
      const unrolled = unrollPathTo1D(aco.bestPathPoints, cells, truth, { left: 25, right: 95 }, 100);
      expect(unrolled.D_j.length).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('geologist (Piyavskii)', () => {
  it('clamps xStar inside [a, b], forbids outside drilling, and scales price with Σ|D_j|', () => {
    const upg = defaultUpgrades();
    const narrowPrice = boreholePrice(1, [{ x0: 10, x1: 30 }], 100, upg, 1);
    const widePrice = boreholePrice(1, [{ x0: 10, x1: 90 }], 100, upg, 1);
    expect(widePrice).toBeGreaterThan(narrowPrice);

    // Steep slope jump would exceed [a,b] without clamp
    const ivs = computeIntervalsState(
      [
        { s: 10, f: 90 },
        { s: 20, f: 10 },
      ],
      [{ x0: 10, x1: 20 }],
      0.5,
    );
    expect(ivs[0]!.xStar).toBeGreaterThanOrEqual(10);
    expect(ivs[0]!.xStar).toBeLessThanOrEqual(20);

    const seeded = seedEndpoints([{ x0: 20, x1: 60 }], 100, 100, 2, upg, 1, (s) => (s - 40) ** 2 + 10);
    const bad = playerDrill(seeded.state, 5, 100, 2, upg, 1, (s) => s);
    expect(bad.error).toBeDefined();

    let st = seeded.state;
    for (let i = 0; i < 6; i += 1) {
      const step = solverStep(st, 100, 2, upg, 1, (s) => (s - 40) ** 2 * 0.1 + 10);
      st = step.state;
      if (step.stopped) break;
    }
    expect(st.converged).toBe(true);
    expect(Math.abs(st.s_best - 40)).toBeLessThan(3);
  });
});

describe('annealing', () => {
  it('respects locked modules and improves energy', () => {
    const rng = createRng(99);
    const ctx = {
      padSuitability: 80,
      g0: 58,
      acoPathCost: 70,
      budgetSavings: 15,
      bestSoilCost: 12,
      preheatBonus: false,
    };
    let st = initAnnealing(
      ['GREENHOUSE', 'DESALINATOR', 'SOLAR', 'WINDBREAK', 'STORAGE'],
      { row: 2, col: 0 },
      -48,
      ctx,
      rng,
    );
    const startE = st.currentEnergy;
    const lockedId = st.modules[0]!.id;
    const lockedPos = { row: st.modules[0]!.row, col: st.modules[0]!.col };
    st = toggleModuleLock(st, lockedId, 1);
    st = annealStep(st, ctx, rng, 20);
    const afterMod = st.modules.find((m) => m.id === lockedId)!;
    expect(afterMod.row).toBe(lockedPos.row);
    expect(afterMod.col).toBe(lockedPos.col);

    const solved = solverAnneal(st, ctx, createRng(99));
    expect(solved.bestEnergy).toBeLessThanOrEqual(startE);
  });
});

describe('economy, progression & spoiler isolation', () => {
  it('prevents softlock, checks upgrade levels, and hides truth on active screens', () => {
    expect(applyCreditsDelta(15, -30, false)).toBe(40);
    expect(computeLevel(0)).toBe(1);
    expect(computeOptimaVersion(computeLevel(550))).toBe('v2.0');

    const failBuy = buyUpgrade('validation_retry', 500, 1, defaultUpgrades());
    expect(failBuy.bought).toBe(false);

    const state = createInitialGameState();
    const pair = generateOrderPair(42, 1, state.upgrades);
    state.activeOrder = pair.publicOrder;
    state.truth = pair.truth;
    state.cells = buildInitialCells(pair.truth, pair.publicOrder.sourceCellId, pair.publicOrder.g0);
    state.screen = 'CARTOGRAPHER';
    const snapBefore = getUiSnapshot(state);
    expect(snapBefore.truth).toBeNull();
    expect(snapBefore.cells.some((c) => !c.probed && c.rock)).toBe(false);

    state.screen = 'VALIDATION';
    expect(getUiSnapshot(state).truth).not.toBeNull();
    expect(
      evaluateProfileAlongCurve([{ x: 0, y: 50 }, { x: 100, y: 50 }], pair.truth.costField, 50, 100),
    ).toBeGreaterThan(0);
  });

  it('penalizes probing hidden rocks with C_ROCK_HIT and analyzes terrace links', () => {
    const store = new GameStore();
    const firstOrder = store.getSnapshot().availableOrders[0]!;
    store.selectOrder(firstOrder.id);
    store.startOrderExpedition();

    const { truth } = generateOrderPair(firstOrder.seed, firstOrder.tier, store.getSnapshot().upgrades);
    let rockId: string | null = null;
    for (let r = 0; r < 8 && !rockId; r += 1) {
      for (let c = 0; c < 8 && !rockId; c += 1) {
        if (truth.rockGrid[r]?.[c]) rockId = `r_${r}_c_${c}`;
      }
    }
    expect(rockId).not.toBeNull();
    const bBefore = store.getSnapshot().B_rem;
    store.probeMapCell(rockId!);
    const after = store.getSnapshot();
    expect(after.B_rem).toBe(bBefore - C_ROCK_HIT);
    expect(after.cells.find((c) => c.id === rockId)?.rock).toBe(true);

    const breakdown = analyzeTerraceLayout(
      [
        { id: 'm0', type: 'DESALINATOR', row: 2, col: 1, locked: false },
        { id: 'm1', type: 'GREENHOUSE', row: 2, col: 2, locked: false },
      ],
      { row: 2, col: 0 },
      { padSuitability: 80, g0: 58, acoPathCost: 70, budgetSavings: 10, bestSoilCost: 12, preheatBonus: false },
    );
    expect(breakdown.links.some((l) => l.kind === 'pipe' && l.delta === -14)).toBe(true);
    expect(breakdown.links.some((l) => l.kind === 'synergy' && l.delta === -14)).toBe(true);
  });
});
