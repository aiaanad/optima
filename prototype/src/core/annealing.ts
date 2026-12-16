import type {
  AnnealContext,
  AnnealTransition,
  AnnealingState,
  ModuleType,
  PlacedModule,
} from './types';

export interface ModuleMeta {
  type: ModuleType;
  title: string;
  short: string;
  baseYield: number;
  hint: string;
}

export const MODULE_CATALOG: Record<ModuleType, ModuleMeta> = {
  GREENHOUSE: {
    type: 'GREENHOUSE',
    title: 'Оранжерея',
    short: 'ГР',
    baseYield: 6,
    hint: 'Любит Опреснитель рядом (−14), но боится тени от Солнца (+12)',
  },
  DESALINATOR: {
    type: 'DESALINATOR',
    title: 'Опреснитель',
    short: 'ОП',
    baseYield: 6,
    hint: 'Даёт сильную отдачу рядом со Вводом воды (−14) и Оранжереей (−14)',
  },
  SOLAR: {
    type: 'SOLAR',
    title: 'Солнечный щит',
    short: 'СЛ',
    baseYield: 5,
    hint: 'Хорош рядом с Накопителем (−7), но затеняет Оранжерею (+12)',
  },
  WINDBREAK: {
    type: 'WINDBREAK',
    title: 'Ветробарьер',
    short: 'ВТ',
    baseYield: 4,
    hint: 'Прикрывает соседние Оранжерею (−10) и Опреснитель (−8) от ветра',
  },
  STORAGE: {
    type: 'STORAGE',
    title: 'Накопитель',
    short: 'НК',
    baseYield: 5,
    hint: 'Усиливает сеть рядом с Солнечным щитом (−7) и Оранжереей (−6)',
  },
};

export const T_MIN = 0.6;
export const COOL_THRESHOLD = 8;
const COOL_GAMMA = 0.96;

function isAdjacent(a: { row: number; col: number }, b: { row: number; col: number }): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function evaluateTerraceEnergy(
  modules: PlacedModule[],
  inlet: { row: number; col: number },
  context: AnnealContext,
): number {
  let energy = 0;

  for (const m of modules) {
    energy -= MODULE_CATALOG[m.type].baseYield;
    if (m.row === inlet.row && m.col === inlet.col) {
      energy += 50;
    }
  }

  for (let i = 0; i < modules.length; i += 1) {
    const a = modules[i]!;
    if (a.type === 'DESALINATOR' && isAdjacent(a, inlet)) {
      energy -= 14;
    }
    if (a.type === 'WINDBREAK' && a.col <= 1) {
      energy -= 4;
    }

    for (let j = i + 1; j < modules.length; j += 1) {
      const b = modules[j]!;
      if (a.row === b.row && a.col === b.col) {
        energy += 50;
        continue;
      }
      if (!isAdjacent(a, b)) continue;

      const pair = [a.type, b.type].sort().join('+');
      if (pair === 'DESALINATOR+GREENHOUSE') energy -= 14;
      else if (pair === 'GREENHOUSE+STORAGE') energy -= 6;
      else if (pair === 'SOLAR+STORAGE') energy -= 7;
      else if (pair === 'DESALINATOR+STORAGE') energy -= 6;
      else if (pair === 'GREENHOUSE+SOLAR') energy += 12;
      else if (pair === 'GREENHOUSE+WINDBREAK') energy -= 10;
      else if (pair === 'DESALINATOR+WINDBREAK') energy -= 8;
    }
  }

  if (context.padSuitability < context.g0) {
    energy += 24;
  }
  energy += Number.isFinite(context.acoPathCost)
    ? Math.max(0, (context.acoPathCost - 75) * 0.12)
    : 25;
  if (context.bestSoilCost <= 16) {
    energy -= 8;
  }
  energy -= 0.35 * Math.max(0, context.budgetSavings);

  return Number(energy.toFixed(2));
}

export interface TerraceLink {
  from: { row: number; col: number };
  to: { row: number; col: number };
  delta: number;
  label: string;
  kind: 'synergy' | 'conflict' | 'pipe';
}

export interface TerraceBreakdown {
  baseYield: number;
  synergyDelta: number;
  stageBonusDelta: number;
  totalEnergy: number;
  links: TerraceLink[];
}

export function analyzeTerraceLayout(
  modules: PlacedModule[],
  inlet: { row: number; col: number },
  context: AnnealContext,
): TerraceBreakdown {
  let baseYield = 0;
  let synergyDelta = 0;
  const links: TerraceLink[] = [];

  for (const m of modules) {
    baseYield -= MODULE_CATALOG[m.type].baseYield;
    if (m.row === inlet.row && m.col === inlet.col) {
      synergyDelta += 50;
    }
  }

  for (let i = 0; i < modules.length; i += 1) {
    const a = modules[i]!;
    if (a.type === 'DESALINATOR' && isAdjacent(a, inlet)) {
      synergyDelta -= 14;
      links.push({
        from: inlet,
        to: { row: a.row, col: a.col },
        delta: -14,
        label: 'НАПОР',
        kind: 'pipe',
      });
    }
    if (a.type === 'WINDBREAK' && a.col <= 1) {
      synergyDelta -= 4;
    }

    for (let j = i + 1; j < modules.length; j += 1) {
      const b = modules[j]!;
      if (a.row === b.row && a.col === b.col) {
        synergyDelta += 50;
        continue;
      }
      if (!isAdjacent(a, b)) continue;

      const pair = [a.type, b.type].sort().join('+');
      let delta = 0;
      let label = '';
      if (pair === 'DESALINATOR+GREENHOUSE') {
        delta = -14;
        label = 'ВЛАГА';
      } else if (pair === 'GREENHOUSE+STORAGE') {
        delta = -6;
        label = 'ОБОГРЕВ';
      } else if (pair === 'SOLAR+STORAGE') {
        delta = -7;
        label = 'ЗАРЯД';
      } else if (pair === 'DESALINATOR+STORAGE') {
        delta = -6;
        label = 'РЕЗЕРВ';
      } else if (pair === 'GREENHOUSE+SOLAR') {
        delta = 12;
        label = 'ТЕНЬ!';
      } else if (pair === 'GREENHOUSE+WINDBREAK') {
        delta = -10;
        label = 'ЗАСЛОН';
      } else if (pair === 'DESALINATOR+WINDBREAK') {
        delta = -8;
        label = 'ЩИТ';
      }
      if (delta !== 0) {
        synergyDelta += delta;
        links.push({
          from: { row: a.row, col: a.col },
          to: { row: b.row, col: b.col },
          delta,
          label,
          kind: delta < 0 ? 'synergy' : 'conflict',
        });
      }
    }
  }

  let stageBonusDelta = 0;
  if (context.padSuitability < context.g0) stageBonusDelta += 24;
  stageBonusDelta += Number.isFinite(context.acoPathCost)
    ? Math.max(0, (context.acoPathCost - 75) * 0.12)
    : 25;
  if (context.bestSoilCost <= 16) stageBonusDelta -= 8;
  stageBonusDelta -= 0.35 * Math.max(0, context.budgetSavings);

  return {
    baseYield: Number(baseYield.toFixed(1)),
    synergyDelta: Number(synergyDelta.toFixed(1)),
    stageBonusDelta: Number(stageBonusDelta.toFixed(1)),
    totalEnergy: Number((baseYield + synergyDelta + stageBonusDelta).toFixed(2)),
    links,
  };
}

function buildRandomModules(
  requiredModules: ModuleType[],
  inlet: { row: number; col: number },
  rng: () => number,
): PlacedModule[] {
  const freeSlots: Array<{ row: number; col: number }> = [];
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 5; c += 1) {
      if (r !== inlet.row || c !== inlet.col) freeSlots.push({ row: r, col: c });
    }
  }
  for (let i = freeSlots.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = freeSlots[i]!;
    freeSlots[i] = freeSlots[j]!;
    freeSlots[j] = tmp;
  }
  return requiredModules.map((type, idx) => {
    const slot = freeSlots[idx] ?? { row: idx % 5, col: Math.floor(idx / 5) };
    return {
      id: `mod_${idx}`,
      type,
      row: slot.row,
      col: slot.col,
      locked: false,
    };
  });
}

export function initAnnealing(
  requiredModules: ModuleType[],
  inlet: { row: number; col: number },
  targetEnergy: number,
  context: AnnealContext,
  rng: () => number,
): AnnealingState {
  // Choose a deceptive local-minimum trap strictly above targetEnergy so cooling blindly fails
  let chosenModules = buildRandomModules(requiredModules, inlet, rng);
  let chosenEnergy = evaluateTerraceEnergy(chosenModules, inlet, context);
  let bestTrapGap = Infinity;

  for (let k = 0; k < 12; k += 1) {
    const cand = buildRandomModules(requiredModules, inlet, rng);
    const e = evaluateTerraceEnergy(cand, inlet, context);
    const desired = targetEnergy + 18;
    const isAboveGoal = e > targetEnergy + 6;
    if (isAboveGoal && Math.abs(e - desired) < bestTrapGap) {
      bestTrapGap = Math.abs(e - desired);
      chosenModules = cand;
      chosenEnergy = e;
    } else if (!Number.isFinite(bestTrapGap) && e > chosenEnergy) {
      chosenModules = cand;
      chosenEnergy = e;
    }
  }

  const initialTemp = context.preheatBonus ? 18 : 24;

  let state: AnnealingState = {
    gridSize: 5,
    inlet,
    modules: chosenModules,
    bestModules: chosenModules.map((m) => ({ ...m })),
    temperature: initialTemp,
    initialTemp,
    currentEnergy: chosenEnergy,
    bestEnergy: chosenEnergy,
    targetEnergy,
    stepCount: 0,
    maxSteps: 10,
    reheatsLeft: 3,
    manualSwapsLeft: 0,
    lastTransition: null,
    recentLog: [],
  };

  if (context.preheatBonus) {
    state = annealStep(state, context, rng, 5);
    state = { ...state, stepCount: 0, recentLog: [] };
  }
  return state;
}

export function metropolisAcceptProb(deltaE: number, temperature: number): number {
  if (deltaE <= 0) return 1;
  return Math.exp(-deltaE / Math.max(0.2, temperature));
}

export function toggleModuleLock(
  state: AnnealingState,
  moduleId: string,
  maxLocks: number,
): AnnealingState {
  const target = state.modules.find((m) => m.id === moduleId);
  if (!target) return state;
  const lockedCount = state.modules.filter((m) => m.locked).length;
  if (!target.locked && lockedCount >= maxLocks) {
    return state;
  }
  return {
    ...state,
    modules: state.modules.map((m) => (m.id === moduleId ? { ...m, locked: !m.locked } : m)),
  };
}

export function adjustTemperature(state: AnnealingState, multiplier: number): AnnealingState {
  if (multiplier > 1 && state.reheatsLeft <= 0) return state;
  const nextT = Math.max(T_MIN, Math.min(40, Number((state.temperature * multiplier).toFixed(2))));
  return {
    ...state,
    temperature: nextT,
    reheatsLeft: multiplier > 1 ? state.reheatsLeft - 1 : state.reheatsLeft,
  };
}

export function annealStep(
  state: AnnealingState,
  context: AnnealContext,
  rng: () => number,
  iterations = 5,
): AnnealingState {
  let modules = state.modules.map((m) => ({ ...m }));
  let bestModules = state.bestModules.map((m) => ({ ...m }));
  let currentEnergy = state.currentEnergy;
  let bestEnergy = state.bestEnergy;
  let T = state.temperature;
  let lastTransition = state.lastTransition;
  const recentLog: AnnealTransition[] = [];

  const unlockedIndices = modules
    .map((m, idx) => (!m.locked ? idx : -1))
    .filter((idx) => idx >= 0);

  if (unlockedIndices.length === 0) {
    return { ...state, stepCount: state.stepCount + 1, recentLog: [] };
  }

  for (let it = 0; it < iterations; it += 1) {
    const pickIdx = unlockedIndices[Math.floor(rng() * unlockedIndices.length)]!;
    const mod = modules[pickIdx]!;
    const candidate = modules.map((m) => ({ ...m }));
    let moveDesc = `${MODULE_CATALOG[mod.type].short}`;

    if (unlockedIndices.length >= 2 && rng() < 0.35) {
      const otherPool = unlockedIndices.filter((idx) => idx !== pickIdx);
      const otherIdx = otherPool[Math.floor(rng() * otherPool.length)]!;
      const other = candidate[otherIdx]!;
      moveDesc = `${MODULE_CATALOG[mod.type].short} ↔ ${MODULE_CATALOG[other.type].short}`;
      const rTmp = candidate[pickIdx]!.row;
      const cTmp = candidate[pickIdx]!.col;
      candidate[pickIdx]!.row = other.row;
      candidate[pickIdx]!.col = other.col;
      other.row = rTmp;
      other.col = cTmp;
    } else {
      const occupied = new Set(candidate.map((m) => `${m.row},${m.col}`));
      occupied.add(`${state.inlet.row},${state.inlet.col}`);
      const empties: Array<{ row: number; col: number }> = [];
      for (let r = 0; r < 5; r += 1) {
        for (let c = 0; c < 5; c += 1) {
          if (!occupied.has(`${r},${c}`)) empties.push({ row: r, col: c });
        }
      }
      if (empties.length > 0) {
        const nextSlot = empties[Math.floor(rng() * empties.length)]!;
        moveDesc = `${MODULE_CATALOG[mod.type].short} → (${nextSlot.row + 1},${nextSlot.col + 1})`;
        candidate[pickIdx] = { ...mod, row: nextSlot.row, col: nextSlot.col };
      }
    }

    const nextEnergy = evaluateTerraceEnergy(candidate, state.inlet, context);
    const deltaE = Number((nextEnergy - currentEnergy).toFixed(1));
    const prob = metropolisAcceptProb(deltaE, T);
    const accept = deltaE <= 0 || rng() < prob;
    lastTransition = {
      desc: moveDesc,
      deltaE,
      acceptProb: Number(prob.toFixed(2)),
      accepted: accept,
    };
    recentLog.push(lastTransition);

    if (accept) {
      modules = candidate;
      currentEnergy = nextEnergy;
      if (nextEnergy < bestEnergy) {
        bestEnergy = nextEnergy;
        bestModules = candidate.map((m) => ({ ...m }));
      }
    }

    T = Math.max(T_MIN, T * COOL_GAMMA);
  }

  return {
    ...state,
    modules,
    bestModules,
    temperature: Number(T.toFixed(2)),
    currentEnergy,
    bestEnergy,
    stepCount: state.stepCount + 1,
    lastTransition,
    recentLog,
  };
}

export function solverAnneal(
  state: AnnealingState,
  context: AnnealContext,
  rng: () => number,
): AnnealingState {
  let cur = state;
  // Cool naturally all the way down to T_MIN without snapping back to a hot lucky snapshot
  for (let round = 0; round < 14; round += 1) {
    cur = annealStep(cur, context, rng, 14);
  }
  return cur;
}
