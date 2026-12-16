import { describe, expect, it } from 'vitest';
import {
  C_ROCK_HIT,
  addAcoBeacon,
  boreholePrice,
  buildInitialCells,
  createRng,
  defaultUpgrades,
  evaluateProfileAlongCurve,
  generateOrderPair,
  initAco,
  initAnnealing,
  isCellInZone,
  mapStepCost,
  parseBaseCoords,
  playerDrill,
  playerNarrow,
  probeCost,
  seedEndpoints,
  setAcoMode,
  solverAnneal,
  solverNarrow,
  solverPickPad,
  solverProbeStep,
  solverStep,
  stepAco,
  totalIntervalsWidth,
  unrollPathTo1D,
  validateOrder,
} from '../src/core';

interface SimMetrics {
  successRate: number;
  acoValidRate: number;
  convergedAmongSuccessRate: number;
  avgAnnealImprovement: number;
  avgBoreholes: number;
  avgSavingsOnSuccess: number;
}

function runSimulation(
  seedsCount: number,
  mode: 'solver' | 'random' | 'no_narrow' | 'random_geo',
  tier: 1 | 2 = 1,
): SimMetrics {
  const upgrades = defaultUpgrades();
  let successes = 0;
  let acoValid = 0;
  let convergedSuccesses = 0;
  let totalAnnealImpr = 0;
  let totalBoreholes = 0;
  let totalSavingsOnSuccess = 0;

  for (let seed = 1; seed <= seedsCount; seed += 1) {
    const rng = createRng(seed * 131 + (mode === 'random' ? 7 : 0));
    const { publicOrder: order, truth } = generateOrderPair(seed, tier, upgrades);
    let cells = buildInitialCells(truth, order.sourceCellId, order.g0);
    let B_rem = order.B;
    let freeProbes = order.freeProbesLeft;
    let nSteps = 0;

    if (mode === 'random') {
      const picks = cells.filter((c) => !c.rock && rng() < 0.15).map((c) => c.id);
      if (picks.length > 0 && B_rem >= mapStepCost(nSteps, upgrades, 1)) {
        B_rem -= mapStepCost(nSteps, upgrades, 1);
        cells = playerNarrow(cells, picks, order.keepLimit, truth, order.g0);
        nSteps += 1;
      }
    } else if (mode !== 'no_narrow') {
      for (let p = 0; p < 7; p += 1) {
        const pCost = probeCost(freeProbes, 1);
        if (B_rem - pCost < order.F + 50) break;
        const prevRocks = cells.filter((c) => c.probed && c.rock).length;
        B_rem -= pCost;
        if (freeProbes > 0) freeProbes -= 1;
        cells = solverProbeStep(cells, truth, order.zone, order.g0, false);
        const nextRocks = cells.filter((c) => c.probed && c.rock).length;
        if (nextRocks > prevRocks) {
          B_rem = Math.max(0, B_rem - C_ROCK_HIT);
        }
      }
      const cost1 = mapStepCost(nSteps, upgrades, 1);
      if (B_rem - cost1 >= order.F + 35) {
        B_rem -= cost1;
        cells = solverNarrow(cells, order.zone, order.g0, order.keepLimit, order.sourceCellId, truth);
        nSteps += 1;
      }
      const hasCleanReady = cells.some(
        (c) =>
          c.probed &&
          !c.rock &&
          !c.subRock &&
          (c.suitability ?? 0) >= order.g0 &&
          isCellInZone(c, order.zone),
      );
      if (!hasCleanReady) {
        const cost2 = mapStepCost(nSteps, upgrades, 1);
        if (B_rem - cost2 >= order.F + 30) {
          B_rem -= cost2;
          cells = solverNarrow(cells, order.zone, order.g0, order.keepLimit, order.sourceCellId, truth);
          nSteps += 1;
        }
      }
    }

    const padId =
      mode === 'random'
        ? (cells.filter((c) => !c.rock)[Math.floor(rng() * 10)]?.id ?? null)
        : solverPickPad(cells, order.zone, order.g0);

    if (!padId) continue;

    let aco = initAco(cells, truth, order.sourceCellId, padId);
    aco = stepAco(aco, cells, truth, order.sourceCellId, padId, rng, 2);
    if (mode !== 'random') {
      const { row: padRow } = parseBaseCoords(padId);
      aco = addAcoBeacon(aco, `r_${padRow}_c_1`, 2);
      aco = setAcoMode(aco, 'explore');
      aco = stepAco(aco, cells, truth, order.sourceCellId, padId, rng, 6);
      aco = setAcoMode(aco, 'exploit');
      aco = stepAco(aco, cells, truth, order.sourceCellId, padId, rng, 6);
    }
    if (aco.bestPathPoints.length >= 2) acoValid += 1;

    const unrolled = unrollPathTo1D(aco.bestPathPoints, cells, truth, order.zone, order.W);
    const updatedOrder = { ...order, L: unrolled.L_path };
    const updatedTruth = {
      ...truth,
      pathCurve: aco.bestPathPoints,
      s_true: unrolled.s_true,
      f_min: unrolled.f_min,
      L_path: unrolled.L_path,
    };

    let keptD = [...unrolled.D_j];
    if (mode !== 'random' && keptD.length > 2 && totalIntervalsWidth(keptD) > 55) {
      keptD = [...keptD].sort((a, b) => b.x1 - b.x0 - (a.x1 - a.x0)).slice(0, 2);
      keptD.sort((a, b) => a.x0 - b.x0);
    }

    const evalFn = (s: number) =>
      evaluateProfileAlongCurve(updatedTruth.pathCurve, updatedTruth.costField, s, order.W);

    const seeded = seedEndpoints(keptD, B_rem, order.W, updatedOrder.L, upgrades, 1, evalFn);
    let geo = seeded.state;

    if (mode === 'random' || mode === 'random_geo') {
      for (let k = 0; k < 4; k += 1) {
        const iv = keptD[Math.floor(rng() * Math.max(1, keptD.length))];
        if (!iv) break;
        const sRand = iv.x0 + rng() * (iv.x1 - iv.x0);
        const res = playerDrill(geo, sRand, order.W, updatedOrder.L, upgrades, 1, evalFn);
        geo = res.state;
        if (res.error) break;
      }
    } else {
      for (let k = 0; k < 14; k += 1) {
        const nextPrice = boreholePrice(geo.boreholes + 1, keptD, order.W, upgrades, 1);
        if (geo.B_rem - nextPrice < order.F) break;
        const step = solverStep(geo, order.W, updatedOrder.L, upgrades, 1, evalFn);
        geo = step.state;
        if (step.stopped) break;
      }
    }

    totalBoreholes += geo.boreholes;

    const padCell = cells.find((c) => c.id === padId) ?? null;
    const inletRow = Math.min(4, Math.max(0, Math.floor((geo.s_best / order.W) * 5)));
    const ctx = {
      padSuitability: padCell?.suitability ?? 40,
      g0: order.g0,
      acoPathCost: aco.bestCost,
      budgetSavings: Math.max(0, geo.B_rem - aco.pipeSurcharge - order.F),
      bestSoilCost: geo.f_best,
      preheatBonus: false,
    };

    const annInit = initAnnealing(
      order.requiredModules,
      { row: inletRow, col: 0 },
      order.targetEnergy,
      ctx,
      rng,
    );
    const annFinal = mode === 'random' ? annInit : solverAnneal(annInit, ctx, rng);
    const impr =
      Math.abs(annInit.currentEnergy) > 1e-6
        ? (annInit.currentEnergy - annFinal.currentEnergy) / Math.abs(annInit.currentEnergy)
        : 0;
    totalAnnealImpr += impr;

    const val = validateOrder({
      order: updatedOrder,
      truth: updatedTruth,
      B_rem: geo.B_rem,
      padCell,
      aco,
      keptD_j: keptD,
      s_best: geo.s_best,
      f_best: geo.f_best,
      boreholes: geo.boreholes,
      annealing: annFinal,
    });

    if (val.allPass) {
      successes += 1;
      totalSavingsOnSuccess += Math.max(0, geo.B_rem - aco.pipeSurcharge - order.F);
      if (geo.converged) convergedSuccesses += 1;
    }
  }

  return {
    successRate: successes / seedsCount,
    acoValidRate: acoValid / seedsCount,
    convergedAmongSuccessRate: successes > 0 ? convergedSuccesses / successes : 0,
    avgAnnealImprovement: totalAnnealImpr / seedsCount,
    avgBoreholes: totalBoreholes / seedsCount,
    avgSavingsOnSuccess: successes > 0 ? totalSavingsOnSuccess / successes : 0,
  };
}

describe('metrics gate (200 seeds)', () => {
  it('passes all gates from docs/METRICS.md without weakened thresholds', () => {
    const solver = runSimulation(200, 'solver', 1);
    const random = runSimulation(200, 'random', 1);
    const noNarrow = runSimulation(200, 'no_narrow', 1);
    const randomGeo = runSimulation(200, 'random_geo', 1);

    expect(solver.successRate).toBeGreaterThan(0.75);
    expect(random.successRate).toBeLessThan(0.20);
    expect(solver.acoValidRate).toBeGreaterThan(0.95);
    expect(solver.convergedAmongSuccessRate).toBeGreaterThan(0.80);
    expect(solver.avgAnnealImprovement).toBeGreaterThan(0.25);
    expect(solver.avgBoreholes).toBeGreaterThanOrEqual(4);
    expect(solver.avgBoreholes).toBeLessThanOrEqual(10);
    expect(solver.avgSavingsOnSuccess).toBeGreaterThanOrEqual(3);
    expect(solver.avgSavingsOnSuccess).toBeLessThanOrEqual(35);

    // Coupling degradation checks
    expect(solver.successRate - noNarrow.successRate).toBeGreaterThanOrEqual(0.15);
    expect(solver.successRate - randomGeo.successRate).toBeGreaterThanOrEqual(0.35);
  });

  it('keeps Tier 2 orders reliably solvable for baseline solver', () => {
    const tier2Solver = runSimulation(60, 'solver', 2);
    expect(tier2Solver.successRate).toBeGreaterThan(0.65);
    expect(tier2Solver.acoValidRate).toBeGreaterThan(0.95);
  });
});
