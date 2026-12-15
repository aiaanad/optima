import {
  C_ROCK_HIT,
  addAcoBeacon,
  adjustTemperature,
  annealStep,
  applyCreditsDelta,
  buildInitialCells,
  buyUpgrade,
  cellCenter,
  computeLevel,
  computeOptimaVersion,
  computeReward,
  computeXpGain,
  createRng,
  defaultUpgrades,
  evaluateProfileAlongCurve,
  generateAvailableOrders,
  generateOrderPair,
  initAco,
  initAnnealing,
  isCellInZone,
  mapStepCost,
  playerDrill,
  playerNarrow,
  probeCell,
  probeCost,
  sampleSuitability,
  seedEndpoints,
  selectSolverKeepIds,
  setAcoMode,
  solverAnneal,
  solverStep,
  stepAco,
  toggleModuleLock,
  unrollPathTo1D,
  validateOrder,
} from '../core';
import type {
  AnnealContext,
  GameState,
  Interval,
  UiSnapshot,
  UpgradeKey,
} from '../core';
import { createInitialGameState, getUiSnapshot } from './gameState';
import { clearPersistedMeta, savePersistedMeta } from './persistence';

type Listener = (snapshot: UiSnapshot) => void;

export class GameStore {
  private state: GameState;
  private listeners = new Set<Listener>();

  constructor() {
    this.state = createInitialGameState();
  }

  getSnapshot(): UiSnapshot {
    return getUiSnapshot(this.state);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const fn of this.listeners) {
      fn(snap);
    }
  }

  private persistMeta(): void {
    savePersistedMeta({
      credits: this.state.credits,
      xp: this.state.xp,
      level: this.state.level,
      optimaVersion: this.state.optimaVersion,
      upgrades: this.state.upgrades,
      completedTerraces: this.state.completedTerraces,
      orderIndex: this.state.orderIndex,
    });
  }

  toggleEngineeringMode(): void {
    this.state = {
      ...this.state,
      engineeringMode: !this.state.engineeringMode,
    };
    this.emit();
  }

  buyWorkshopUpgrade(key: UpgradeKey): void {
    const res = buyUpgrade(key, this.state.credits, this.state.level, this.state.upgrades);
    if (!res.bought) {
      this.state = {
        ...this.state,
        lastMessage: res.reason ?? 'Покупка недоступна.',
      };
      this.emit();
      return;
    }
    this.state = {
      ...this.state,
      credits: res.credits,
      upgrades: res.upgrades,
      availableOrders: generateAvailableOrders(
        this.state.orderIndex,
        this.state.level,
        res.upgrades,
      ),
      lastMessage: 'Модуль калибровки установлен в мастерской.',
    };
    this.persistMeta();
    this.emit();
  }

  resetCampaign(): void {
    clearPersistedMeta();
    this.state = createInitialGameState();
    this.state.lastMessage = 'Профиль мастерской сброшен. ОПТИМА возвращена к v0.1.';
    this.emit();
  }

  selectOrder(orderId: string): void {
    const target = this.state.availableOrders.find((o) => o.id === orderId);
    if (!target) return;
    const { publicOrder, truth } = generateOrderPair(
      target.seed,
      target.tier,
      this.state.upgrades,
    );
    this.state = {
      ...this.state,
      screen: 'ORDER_CARD',
      activeOrder: publicOrder,
      truth,
      lastMessage: `Изучите контракт «${publicOrder.title}» перед выездом.`,
    };
    this.emit();
  }

  returnToWorkshop(): void {
    this.state = {
      ...this.state,
      screen: 'WORKSHOP',
      activeOrder: null,
      truth: null,
      cells: [],
      selectedCellIds: [],
      padCellId: null,
      aco: null,
      D_j: [],
      keptD_j: [],
      intervals: [],
      known: [],
      annealing: null,
      validation: null,
      lastMessage: 'Возврат в мастерскую.',
    };
    this.emit();
  }

  startOrderExpedition(): void {
    const order = this.state.activeOrder;
    const truth = this.state.truth;
    if (!order || !truth) return;

    const cells = buildInitialCells(truth, order.sourceCellId, order.g0);
    this.state = {
      ...this.state,
      screen: 'CARTOGRAPHER',
      cells,
      selectedCellIds: [],
      padCellId: null,
      nSteps: 0,
      B_rem: order.B,
      freeProbesLeft: order.freeProbesLeft,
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
      lastMessage:
        'Этап 1: Зондируйте клетки, выберите до K областей для сужения, укажите площадку P и проложите трассу ACO.',
    };
    this.emit();
  }

  probeMapCell(cellId: string): void {
    const order = this.state.activeOrder;
    const truth = this.state.truth;
    if (!order || !truth) return;
    const cell = this.state.cells.find((c) => c.id === cellId);
    if (!cell || cell.probed) return;

    const cost = probeCost(this.state.freeProbesLeft, this.state.level);
    if (this.state.B_rem + 1e-9 < cost) {
      this.state = { ...this.state, lastMessage: 'Недостаточно бюджета для зондирования.' };
      this.emit();
      return;
    }

    const nextCells = probeCell(
      this.state.cells,
      truth,
      cellId,
      order.g0,
      this.state.upgrades.sonar_probes,
    );
    const nextProbes = Math.max(0, this.state.freeProbesLeft - 1);
    const probedCell = nextCells.find((c) => c.id === cellId);
    const hitRock = Boolean(probedCell?.rock);
    const rockPenalty = hitRock ? C_ROCK_HIT : 0;
    const nextB = Math.max(0, Number((this.state.B_rem - cost - rockPenalty).toFixed(2)));

    this.state = {
      ...this.state,
      cells: nextCells,
      freeProbesLeft: nextProbes,
      B_rem: nextB,
      lastMessage: hitRock
        ? `АВАРИЯ ЗОНДА: скрытая скала! Ремонт бура -${C_ROCK_HIT} кр. Муравьи обойдут этот участок.`
        : (probedCell?.suitability ?? 0) < order.g0
          ? `Слабый грунт G=${probedCell?.suitability ?? '?'} (< g0=${order.g0}). Опасных соседей: ${probedCell?.hazardCount ?? 0}.`
          : `Зонд: пригодный грунт G=${probedCell?.suitability ?? '?'}! Опасных соседей: ${probedCell?.hazardCount ?? 0}.`,
    };
    this.emit();
  }

  toggleSelectCell(cellId: string): void {
    const order = this.state.activeOrder;
    if (!order) return;
    const cell = this.state.cells.find((c) => c.id === cellId);
    if (!cell || (cell.probed && cell.rock)) return;

    const exists = this.state.selectedCellIds.includes(cellId);
    if (exists) {
      this.state = {
        ...this.state,
        selectedCellIds: this.state.selectedCellIds.filter((id) => id !== cellId),
      };
      this.emit();
      return;
    }

    if (this.state.selectedCellIds.length >= order.keepLimit) {
      this.state = {
        ...this.state,
        lastMessage: `Можно оставить не более ${order.keepLimit} подобластей для шага сужения.`,
      };
      this.emit();
      return;
    }

    this.state = {
      ...this.state,
      selectedCellIds: [...this.state.selectedCellIds, cellId],
    };
    this.emit();
  }

  narrowSelectedCells(): void {
    const order = this.state.activeOrder;
    const truth = this.state.truth;
    if (!order || !truth) return;
    if (this.state.selectedCellIds.length === 0) {
      this.state = {
        ...this.state,
        lastMessage: 'Отметьте хотя бы 1 клетку для сохранения при сужении.',
      };
      this.emit();
      return;
    }

    const cost = mapStepCost(this.state.nSteps, this.state.upgrades, this.state.level);
    if (this.state.B_rem + 1e-9 < cost) {
      this.state = { ...this.state, lastMessage: 'Недостаточно бюджета на шаг сужения.' };
      this.emit();
      return;
    }

    const nextCells = playerNarrow(
      this.state.cells,
      this.state.selectedCellIds,
      order.keepLimit,
      truth,
      order.g0,
    );

    // Preserve pad if old pad cell or one of its children survived
    let nextPadId = this.state.padCellId;
    if (nextPadId && !nextCells.some((c) => c.id === nextPadId)) {
      const childPrefix = `${nextPadId}_`;
      const children = nextCells.filter((c) => c.id.startsWith(childPrefix));
      children.sort((a, b) => (b.suitability ?? 0) - (a.suitability ?? 0));
      nextPadId = children[0]?.id ?? null;
    }

    let nextAco = this.state.aco;
    let nextDj = this.state.D_j;
    if (nextPadId && nextAco) {
      const rng = createRng(order.seed + this.state.nSteps * 13 + nextAco.iterations);
      nextAco = stepAco(nextAco, nextCells, truth, order.sourceCellId, nextPadId, rng, 6);
      if (nextAco.bestPathPoints.length >= 2) {
        nextDj = unrollPathTo1D(
          nextAco.bestPathPoints,
          nextCells,
          truth,
          order.zone,
          order.W,
        ).D_j;
      }
    }

    this.state = {
      ...this.state,
      cells: nextCells,
      selectedCellIds: [],
      padCellId: nextPadId,
      nSteps: this.state.nSteps + 1,
      B_rem: Number((this.state.B_rem - cost).toFixed(2)),
      aco: nextAco,
      D_j: nextDj,
      lastMessage: `Сетка сужена (${nextCells.length} подклеток).`,
    };
    this.emit();
  }

  solverSelectAndNarrow(): void {
    const order = this.state.activeOrder;
    if (!order) return;
    const ids = selectSolverKeepIds(
      this.state.cells,
      order.zone,
      order.g0,
      order.keepLimit,
      order.sourceCellId,
    );
    this.state = { ...this.state, selectedCellIds: ids };
    this.narrowSelectedCells();
  }

  pickTerracePad(cellId: string): void {
    const order = this.state.activeOrder;
    const truth = this.state.truth;
    if (!order || !truth) return;
    let workingCells = this.state.cells;
    let workingB = this.state.B_rem;
    let workingFreeProbes = this.state.freeProbesLeft;

    let cell = workingCells.find((c) => c.id === cellId);
    if (!cell) return;
    if (cell.probed && cell.rock) {
      this.state = { ...this.state, lastMessage: 'Нельзя ставить террасу на скалу.' };
      this.emit();
      return;
    }
    if (!isCellInZone(cell, order.zone)) {
      this.state = {
        ...this.state,
        lastMessage: 'Площадка террасы должна находиться внутри зоны заказчика.',
      };
      this.emit();
      return;
    }

    // Auto-probe unprobed pad cell so hidden rocks cannot be bypassed for free
    if (!cell.probed) {
      const pCost = probeCost(workingFreeProbes, this.state.level);
      if (workingB + 1e-9 < pCost) {
        this.state = { ...this.state, lastMessage: 'Недостаточно бюджета для разведки площадки.' };
        this.emit();
        return;
      }
      workingCells = probeCell(
        workingCells,
        truth,
        cellId,
        order.g0,
        this.state.upgrades.sonar_probes,
      );
      workingFreeProbes = Math.max(0, workingFreeProbes - 1);
      cell = workingCells.find((c) => c.id === cellId);
      const hitRock = Boolean(cell?.rock);
      workingB = Math.max(0, Number((workingB - pCost - (hitRock ? C_ROCK_HIT : 0)).toFixed(2)));
      if (hitRock) {
        this.state = {
          ...this.state,
          cells: workingCells,
          B_rem: workingB,
          freeProbesLeft: workingFreeProbes,
          lastMessage: `Под выбранной площадкой скрытая скала! Ремонт бура -${C_ROCK_HIT} кр. Выберите другую клетку.`,
        };
        this.emit();
        return;
      }
    }

    const baseAco = initAco(workingCells, truth, order.sourceCellId, cellId);
    const waves = this.state.upgrades.pheromone_memory ? 11 : 6;
    const rng = createRng(order.seed * 19 + cellId.length);
    const aco = stepAco(
      baseAco,
      workingCells,
      truth,
      order.sourceCellId,
      cellId,
      rng,
      waves,
    );
    const nextDj =
      aco.bestPathPoints.length >= 2
        ? unrollPathTo1D(aco.bestPathPoints, workingCells, truth, order.zone, order.W).D_j
        : [];

    this.state = {
      ...this.state,
      cells: workingCells,
      B_rem: workingB,
      freeProbesLeft: workingFreeProbes,
      padCellId: cellId,
      aco,
      D_j: nextDj,
      lastMessage:
        aco.bestPathPoints.length >= 2
          ? `Площадка P★ установлена (G=${cell?.suitability ?? '?'}). Муравьи проложили водопровод (${nextDj.length} интерв.).`
          : 'Не удалось проложить водопровод к этой клетке (скалы перекрывают путь).',
    };
    this.emit();
  }

  setColonyMode(mode: 'explore' | 'exploit'): void {
    if (!this.state.aco) return;
    this.state = {
      ...this.state,
      aco: setAcoMode(this.state.aco, mode),
      lastMessage:
        mode === 'explore'
          ? 'Рой переключён в режим Разведки (высокое испарение, поиск обходов).'
          : 'Рой переключён в режим Фиксации (усиление главного русла).',
    };
    this.emit();
  }

  toggleAcoBeacon(cellId: string): void {
    if (!this.state.aco) return;
    const maxBeacons = this.state.upgrades.pheromone_memory ? 3 : 2;
    const aco = addAcoBeacon(this.state.aco, cellId, maxBeacons);
    this.state = {
      ...this.state,
      aco,
      lastMessage: `Феромонный маяк обновлён (активно маяков: ${aco.beacons.length}/${maxBeacons}).`,
    };
    this.emit();
  }

  runAcoWave(): void {
    const order = this.state.activeOrder;
    const truth = this.state.truth;
    if (!order || !truth || !this.state.aco || !this.state.padCellId) return;
    const rng = createRng(order.seed + this.state.aco.iterations * 29 + 7);
    const waves = this.state.upgrades.pheromone_memory ? 10 : 6;
    const aco = stepAco(
      this.state.aco,
      this.state.cells,
      truth,
      order.sourceCellId,
      this.state.padCellId,
      rng,
      waves,
    );
    const nextDj =
      aco.bestPathPoints.length >= 2
        ? unrollPathTo1D(aco.bestPathPoints, this.state.cells, truth, order.zone, order.W).D_j
        : [];
    this.state = {
      ...this.state,
      aco,
      D_j: nextDj,
      lastMessage: `Волна ACO #${aco.iterations}: стоимость трассы ${aco.bestCost.toFixed(1)}, интервалов ${nextDj.length}.`,
    };
    this.emit();
  }

  finishCartographer(): void {
    const order = this.state.activeOrder;
    const truth = this.state.truth;
    if (!order || !truth || !this.state.padCellId || !this.state.aco) {
      this.state = {
        ...this.state,
        lastMessage: 'Выберите площадку террасы и дождитесь трассы ACO.',
      };
      this.emit();
      return;
    }
    if (this.state.aco.bestPathPoints.length < 2) {
      this.state = {
        ...this.state,
        lastMessage: 'Нет действующей трассы до площадки.',
      };
      this.emit();
      return;
    }

    const unrolled = unrollPathTo1D(
      this.state.aco.bestPathPoints,
      this.state.cells,
      truth,
      order.zone,
      order.W,
    );
    if (unrolled.D_j.length === 0) {
      this.state = {
        ...this.state,
        lastMessage: 'Трасса не пересекает ни одной оставленной подобласти. Сдвиньте площадку или расширьте выбор.',
      };
      this.emit();
      return;
    }

    this.state = {
      ...this.state,
      screen: 'PRUNE',
      activeOrder: { ...order, L: unrolled.L_path },
      truth: {
        ...truth,
        pathCurve: this.state.aco.bestPathPoints,
        s_true: unrolled.s_true,
        f_min: unrolled.f_min,
        L_path: unrolled.L_path,
      },
      D_j: unrolled.D_j,
      keptD_j: [...unrolled.D_j],
      lastMessage:
        'Прореживание: отключите лишние краевые участки трассы, чтобы снизить цену каждой скважины.',
    };
    this.emit();
  }

  togglePruneInterval(idx: number): void {
    const target = this.state.D_j[idx];
    if (!target) return;
    const isKept = this.state.keptD_j.some(
      (iv) => Math.abs(iv.x0 - target.x0) < 1e-6 && Math.abs(iv.x1 - target.x1) < 1e-6,
    );
    let nextKept: Interval[];
    if (isKept) {
      if (this.state.keptD_j.length <= 1) {
        this.state = {
          ...this.state,
          lastMessage: 'Должен остаться хотя бы один интервал для бурения.',
        };
        this.emit();
        return;
      }
      nextKept = this.state.keptD_j.filter(
        (iv) => Math.abs(iv.x0 - target.x0) >= 1e-6 || Math.abs(iv.x1 - target.x1) >= 1e-6,
      );
    } else {
      nextKept = [...this.state.keptD_j, target].sort((a, b) => a.x0 - b.x0);
    }
    this.state = { ...this.state, keptD_j: nextKept };
    this.emit();
  }

  proceedToGeologist(): void {
    const order = this.state.activeOrder;
    const truth = this.state.truth;
    if (!order || !truth) return;

    const evalFn = (s: number) =>
      evaluateProfileAlongCurve(truth.pathCurve, truth.costField, s, order.W);
    const seeded = seedEndpoints(
      this.state.keptD_j,
      this.state.B_rem,
      order.W,
      order.L,
      this.state.upgrades,
      this.state.level,
      evalFn,
    );

    this.state = {
      ...this.state,
      screen: 'GEOLOGIST',
      ...seeded.state,
      lastMessage:
        seeded.error ??
        'Этап 2: Бурите внутри зелёных интервалов. Ищите самый низкий угол «пилы Пиявского» (R_min).',
    };
    this.emit();
  }

  drillAt(s: number): void {
    const order = this.state.activeOrder;
    const truth = this.state.truth;
    if (!order || !truth) return;

    const evalFn = (x: number) =>
      evaluateProfileAlongCurve(truth.pathCurve, truth.costField, x, order.W);
    const res = playerDrill(
      {
        keptD_j: this.state.keptD_j,
        intervals: this.state.intervals,
        known: this.state.known,
        f_best: this.state.f_best,
        s_best: this.state.s_best,
        boreholes: this.state.boreholes,
        converged: this.state.converged,
        B_rem: this.state.B_rem,
      },
      s,
      order.W,
      order.L,
      this.state.upgrades,
      this.state.level,
      evalFn,
    );

    this.state = {
      ...this.state,
      ...res.state,
      lastMessage:
        res.error ??
        (res.state.converged
          ? 'Пиявский сошёлся (R_min ≥ f_best − ε)! Можно переходить к сборке террасы.'
          : `Скважина пробурена: s=${s.toFixed(1)}, лучший минимум f_best=${res.state.f_best.toFixed(1)}.`),
    };
    this.emit();
  }

  drillSolverHint(): void {
    const order = this.state.activeOrder;
    const truth = this.state.truth;
    if (!order || !truth) return;

    const evalFn = (x: number) =>
      evaluateProfileAlongCurve(truth.pathCurve, truth.costField, x, order.W);
    const res = solverStep(
      {
        keptD_j: this.state.keptD_j,
        intervals: this.state.intervals,
        known: this.state.known,
        f_best: this.state.f_best,
        s_best: this.state.s_best,
        boreholes: this.state.boreholes,
        converged: this.state.converged,
        B_rem: this.state.B_rem,
      },
      order.W,
      order.L,
      this.state.upgrades,
      this.state.level,
      evalFn,
    );

    this.state = {
      ...this.state,
      ...res.state,
      lastMessage: res.error
        ? res.error
        : res.stopped
          ? 'Алгоритм Пиявского достиг сходимости.'
          : `Рекомендация ОПТИМЫ выполнена: f_best=${res.state.f_best.toFixed(1)}.`,
    };
    this.emit();
  }

  private buildAnnealContext(): AnnealContext {
    const order = this.state.activeOrder!;
    const truth = this.state.truth!;
    const padCell = this.state.cells.find((c) => c.id === this.state.padCellId);
    const center = padCell ? cellCenter(padCell) : { x: 50, y: 50 };
    const padSuitability = sampleSuitability(truth.suitabilityGrid, center.x, center.y);
    return {
      padSuitability,
      g0: order.g0,
      acoPathCost: this.state.aco?.bestCost ?? 100,
      budgetSavings: Math.max(0, this.state.B_rem - order.F),
      bestSoilCost: this.state.f_best,
      preheatBonus: this.state.upgrades.thermal_preheat,
    };
  }

  finishGeologist(): void {
    const order = this.state.activeOrder;
    if (!order) return;

    const inletRow = Math.min(4, Math.max(0, Math.floor((this.state.s_best / order.W) * 5)));
    const inlet = { row: inletRow, col: 0 };
    const context = this.buildAnnealContext();
    const rng = createRng(order.seed * 41 + Math.round(this.state.s_best));
    const annealing = initAnnealing(
      order.requiredModules,
      inlet,
      order.targetEnergy,
      context,
      rng,
    );

    this.state = {
      ...this.state,
      screen: 'ANNEALING',
      annealing,
      lastMessage:
        'Этап 3: Управляйте температурой отжига и заморозкой модулей, чтобы снизить энергию ниже цели.',
    };
    this.emit();
  }

  toggleLock(moduleId: string): void {
    if (!this.state.annealing) return;
    const maxLocks = this.state.upgrades.thermal_preheat ? 2 : 1;
    const next = toggleModuleLock(this.state.annealing, moduleId, maxLocks);
    this.state = {
      ...this.state,
      annealing: next,
      lastMessage: `Зафиксировано модулей: ${next.modules.filter((m) => m.locked).length}/${maxLocks}.`,
    };
    this.emit();
  }

  heatOrCool(multiplier: number): void {
    if (!this.state.annealing) return;
    const next = adjustTemperature(this.state.annealing, multiplier);
    this.state = {
      ...this.state,
      annealing: next,
      lastMessage: `Температура отжига изменена до T=${next.temperature}.`,
    };
    this.emit();
  }

  runAnnealStep(): void {
    const order = this.state.activeOrder;
    if (!order || !this.state.annealing) return;
    const context = this.buildAnnealContext();
    const rng = createRng(order.seed + this.state.annealing.stepCount * 53 + 9);
    const next = annealStep(this.state.annealing, context, rng, 18);
    this.state = {
      ...this.state,
      annealing: next,
      lastMessage: `Шаг отжига #${next.stepCount}: лучшая энергия E=${next.bestEnergy} (цель ≤ ${next.targetEnergy}).`,
    };
    this.emit();
  }

  runSolverAnneal(): void {
    const order = this.state.activeOrder;
    if (!order || !this.state.annealing) return;
    const context = this.buildAnnealContext();
    const rng = createRng(order.seed + this.state.annealing.stepCount * 53 + 17);
    const next = solverAnneal(this.state.annealing, context, rng);
    this.state = {
      ...this.state,
      annealing: next,
      lastMessage: `Охлаждение завершено: лучшая энергия E=${next.bestEnergy} (цель ≤ ${next.targetEnergy}).`,
    };
    this.emit();
  }

  finishAnnealing(): void {
    const order = this.state.activeOrder;
    const truth = this.state.truth;
    if (!order || !truth) return;
    const padCell = this.state.cells.find((c) => c.id === this.state.padCellId) ?? null;
    const validation = validateOrder({
      order,
      truth,
      B_rem: this.state.B_rem,
      padCell,
      aco: this.state.aco,
      keptD_j: this.state.keptD_j,
      s_best: this.state.s_best,
      f_best: this.state.f_best,
      boreholes: this.state.boreholes,
      annealing: this.state.annealing,
    });

    this.state = {
      ...this.state,
      screen: 'VALIDATION',
      validation,
      lastMessage: validation.allPass
        ? 'Все 4 проверки пройдены! ОПТИМА готова зафиксировать результат.'
        : 'Обнаружены отклонения от требований заказа. Проверьте отчёт валидации.',
    };
    this.emit();
  }

  retryFromValidation(target: 'GEOLOGIST' | 'ANNEALING'): void {
    if (!this.state.upgrades.validation_retry || this.state.retryUsed) return;
    if (this.state.validation?.allPass) return;
    this.state = {
      ...this.state,
      screen: target,
      retryUsed: true,
      validation: null,
      lastMessage: 'Аварийная перепроверка активирована: исправьте решение с текущим бюджетом.',
    };
    this.emit();
  }

  confirmValidationResult(): void {
    const order = this.state.activeOrder;
    const validation = this.state.validation;
    if (!order || !validation) return;

    const deltaCredits = computeReward(order, this.state.B_rem, validation.allPass, this.state.level);
    const nextCredits = applyCreditsDelta(this.state.credits, deltaCredits, validation.allPass);
    const xpGain = computeXpGain(
      order.tier,
      validation.allPass,
      this.state.annealing?.bestEnergy ?? 0,
      order.targetEnergy,
    );
    const nextXp = this.state.xp + xpGain;
    const nextLevel = computeLevel(nextXp);
    const nextVersion = computeOptimaVersion(nextLevel);
    const nextTerraces = validation.allPass
      ? [
          ...this.state.completedTerraces,
          {
            orderId: order.id,
            title: order.title,
            settlement: order.settlement,
            tier: order.tier,
            reward: deltaCredits,
            energy: this.state.annealing?.bestEnergy ?? 0,
          },
        ]
      : this.state.completedTerraces;

    this.state = {
      ...this.state,
      screen: 'RESULT',
      credits: nextCredits,
      xp: nextXp,
      level: nextLevel,
      optimaVersion: nextVersion,
      completedTerraces: nextTerraces,
      lastReward: deltaCredits,
      lastXpGain: xpGain,
      lastMessage: validation.allPass
        ? `Терраса ожила! Начислено +${deltaCredits} кр. и +${xpGain} XP.`
        : `Заказ не принят (${deltaCredits} кр., +${xpGain} XP телеметрии).`,
    };
    this.persistMeta();
    this.emit();
  }

  finishResultToWorkshop(): void {
    const nextIdx = this.state.orderIndex + 1;
    const nextOrders = generateAvailableOrders(nextIdx, this.state.level, this.state.upgrades);
    this.state = {
      ...this.state,
      screen: 'WORKSHOP',
      orderIndex: nextIdx,
      availableOrders: nextOrders,
      activeOrder: null,
      truth: null,
      cells: [],
      selectedCellIds: [],
      padCellId: null,
      aco: null,
      D_j: [],
      keptD_j: [],
      intervals: [],
      known: [],
      annealing: null,
      validation: null,
      lastMessage: `ОПТИМА ${this.state.optimaVersion}: доступны новые контракты (${nextOrders.length}).`,
    };
    this.persistMeta();
    this.emit();
  }
}

export const gameStore = new GameStore();
export { defaultUpgrades };
