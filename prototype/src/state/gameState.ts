import {
  START_CREDITS,
  computeLevel,
  computeOptimaVersion,
  defaultUpgrades,
  generateAvailableOrders,
} from '../core';
import type { GameState, UiSnapshot } from '../core';
import { loadPersistedMeta } from './persistence';

export function createInitialGameState(): GameState {
  const saved = loadPersistedMeta();
  const xp = saved?.xp ?? 0;
  const level = computeLevel(xp);
  const optimaVersion = computeOptimaVersion(level);
  const upgrades = saved?.upgrades
    ? { ...defaultUpgrades(), ...saved.upgrades }
    : defaultUpgrades();
  const orderIndex = saved?.orderIndex ?? 0;

  return {
    screen: 'WORKSHOP',
    engineeringMode: false,
    credits: saved?.credits ?? START_CREDITS,
    xp,
    level,
    optimaVersion,
    upgrades,
    availableOrders: generateAvailableOrders(orderIndex, level, upgrades),
    completedTerraces: saved?.completedTerraces ?? [],
    orderIndex,

    activeOrder: null,
    truth: null,

    cells: [],
    selectedCellIds: [],
    padCellId: null,
    nSteps: 0,
    B_rem: 0,
    freeProbesLeft: 0,
    acoWavesLeft: 0,
    aco: null,
    D_j: [],

    keptD_j: [],
    intervals: [],
    known: [],
    f_best: Infinity,
    s_best: 0,
    boreholes: 0,
    converged: false,

    annealing: null,

    retryUsed: false,
    validation: null,
    lastReward: 0,
    lastXpGain: 0,
    lastMessage:
      'ОПТИМА готова к калибровке. Выберите контракт на стойке или установите модуль в мастерской.',
  };
}

export function getUiSnapshot(state: GameState): UiSnapshot {
  const revealTruth = state.screen === 'VALIDATION' || state.screen === 'RESULT';
  return {
    ...state,
    cells: revealTruth
      ? state.cells
      : state.cells.map((c) => (c.probed ? c : { ...c, rock: false })),
    truth: revealTruth ? state.truth : null,
  };
}
