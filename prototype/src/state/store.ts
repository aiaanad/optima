import {
  C_ROCK_HIT,
  addAcoBeacon,
  adjustTemperature,
  annealStep,
  applyCreditsDelta,
  buildInitialCells,
  buyUpgrade,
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
  seedEndpoints,
  setAcoMode,
  stepAco,
  summarizeRegion,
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
      lastMessage: 'Улучшение установлено в мастерской.',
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
      acoWavesLeft: this.state.upgrades.pheromone_memory ? 5 : 4,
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
        'Этап 1: Разведайте клетки зондом, уточните лучшие участки «2×2», выберите чистую площадку и проведите воду в обход ила.',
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
    const minG = probedCell?.suitability ?? 0;
    const maxG = probedCell?.maxSuitability ?? minG;
    const dragNote = (probedCell?.drag ?? 1) > 1.5 ? ' Вязкий ил — труба здесь подорожает!' : '';

    let msg: string;
    if (hitRock) {
      msg = `АВАРИЯ ЗОНДА: сплошная скала! Ремонт -${C_ROCK_HIT} кр.`;
    } else if (probedCell?.subRock) {
      msg = `Зонд: внутри есть скальные вкрапления и разброс прочности ${minG}..${maxG}. Уточните клетку 2×2!${dragNote}`;
    } else if (minG < order.g0) {
      msg = `Зонд: худшая точка ${minG} (макс. ${maxG}), пока ниже нормы ${order.g0}. Сузьте 2×2 или ищите дальше.${dragNote}`;
    } else {
      msg = `Зонд: чистый грунт! Мин. прочность ${minG} (выше ${order.g0}).${dragNote}`;
    }

    this.state = {
      ...this.state,
      cells: nextCells,
      freeProbesLeft: nextProbes,
      B_rem: nextB,
      lastMessage: msg,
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

    const hasSubdivided = this.state.cells.some((c) => c.level >= 1);
    const limit = hasSubdivided ? order.keepLimit * 2 : order.keepLimit;
    if (this.state.selectedCellIds.length >= limit) {
      this.state = {
        ...this.state,
        lastMessage: `На этом шаге можно выделить не более ${limit} участков.`,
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
        lastMessage: 'Отметьте хотя бы 1 клетку для уточнения 2×2.',
      };
      this.emit();
      return;
    }

    const cost = mapStepCost(this.state.nSteps, this.state.upgrades, this.state.level);
    if (this.state.B_rem + 1e-9 < cost) {
      this.state = { ...this.state, lastMessage: 'Недостаточно бюджета на шаг уточнения.' };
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

    let nextPadId = this.state.padCellId;
    if (nextPadId && !nextCells.some((c) => c.id === nextPadId)) {
      const childPrefix = `${nextPadId}_`;
      const children = nextCells.filter((c) => c.id.startsWith(childPrefix) && !c.rock);
      children.sort((a, b) => {
        const cleanA = !a.subRock ? 1 : 0;
        const cleanB = !b.subRock ? 1 : 0;
        if (cleanB !== cleanA) return cleanB - cleanA;
        return (b.suitability ?? 0) - (a.suitability ?? 0);
      });
      nextPadId = children[0]?.id ?? null;
    }

    const nextAco = this.state.aco;
    let nextDj = this.state.D_j;
    if (nextPadId && nextAco && nextAco.bestPathPoints.length >= 2) {
      nextDj = unrollPathTo1D(
        nextAco.bestPathPoints,
        nextCells,
        truth,
        order.zone,
        order.W,
      ).D_j;
    }

    const cleanReadyCount = nextCells.filter(
      (c) =>
        c.probed &&
        !c.rock &&
        !c.subRock &&
        (c.suitability ?? 0) >= order.g0 &&
        isCellInZone(c, order.zone),
    ).length;

    this.state = {
      ...this.state,
      cells: nextCells,
      selectedCellIds: [],
      padCellId: nextPadId,
      nSteps: this.state.nSteps + 1,
      B_rem: Number((this.state.B_rem - cost).toFixed(2)),
      aco: nextAco,
      D_j: nextDj,
      lastMessage:
        cleanReadyCount > 0
          ? `Карта уточнена (${nextCells.length} участков). Открыт чистый грунт без скал — можно ставить площадку!`
          : `Карта уточнена (${nextCells.length} участков). Отброшены слабые и скальные четверти.`,
    };
    this.emit();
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
      this.state = { ...this.state, lastMessage: 'Нельзя ставить террасу на сплошную скалу.' };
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
          lastMessage: `Под выбранной клеткой скала! Ремонт -${C_ROCK_HIT} кр. Выберите другую клетку.`,
        };
        this.emit();
        return;
      }
    }

    if (cell?.subRock || (cell?.suitability ?? 0) < order.g0) {
      const reason = cell?.subRock
        ? `В клетке скрытые скальные пики (мин. ${cell.suitability ?? 0}). Выделите её и нажмите «Уточнить 2×2»!`
        : `Слабый грунт (мин. ${cell?.suitability ?? 0} < ${order.g0}). Сузьте перспективные клетки «2×2», чтобы отделить чистую площадку.`;
      this.state = {
        ...this.state,
        cells: workingCells,
        B_rem: workingB,
        freeProbesLeft: workingFreeProbes,
        lastMessage: reason,
      };
      this.emit();
      return;
    }

    const baseAco = initAco(workingCells, truth, order.sourceCellId, cellId);
    const rng = createRng(order.seed * 19 + cellId.length);
    const aco = stepAco(baseAco, workingCells, truth, order.sourceCellId, cellId, rng, 2);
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
          ? aco.pipeSurcharge > 0
            ? `Площадка готова (мин. ${cell?.suitability ?? '?'}). Муравьи пошли по вязкому илу (+${aco.pipeSurcharge} кр. переплаты) — ставьте Маяк и включайте Разведку!`
            : `Площадка готова (мин. ${cell?.suitability ?? '?'}). Муравьи сразу нашли чистый обход без переплат!`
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
          ? 'Режим «Разведка»: старый след быстро выветривается, муравьи ищут обход к маякам.'
          : 'Режим «Фиксация»: муравьи плотно закрепляют и выпрямляют лучший найденный путь.',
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
      lastMessage: `Маяк маршрута обновлён (${aco.beacons.length}/${maxBeacons}). Запустите волну в режиме «Разведка», чтобы увести поток в обход ила.`,
    };
    this.emit();
  }

  runAcoWave(): void {
    const order = this.state.activeOrder;
    const truth = this.state.truth;
    if (!order || !truth || !this.state.aco || !this.state.padCellId) return;
    if (this.state.acoWavesLeft <= 0) {
      this.state = {
        ...this.state,
        lastMessage: 'Лимит волн исчерпан — переходите к выбору участков трассы.',
      };
      this.emit();
      return;
    }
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
    const nextWavesLeft = this.state.acoWavesLeft - 1;
    this.state = {
      ...this.state,
      acoWavesLeft: nextWavesLeft,
      aco,
      D_j: nextDj,
      lastMessage:
        aco.pipeSurcharge === 0
          ? `Чистый обход найден! Переплата за вязкий ил снижена до 0 кр. Можно переходить дальше.`
          : `Волна проведена: маршрут всё ещё задевает вязкий ил (переплата +${aco.pipeSurcharge} кр.). Поставьте маяк на чистую клетку и запустите «Разведку»!`,
    };
    this.emit();
  }

  finishCartographer(): void {
    const order = this.state.activeOrder;
    const truth = this.state.truth;
    if (!order || !truth || !this.state.padCellId || !this.state.aco) {
      this.state = {
        ...this.state,
        lastMessage: 'Выберите площадку террасы и проложите к ней водопровод.',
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
        lastMessage: 'Трасса не пересекает ни одной оставленной области. Сдвиньте площадку или оставьте путь.',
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
        'Отключите лишние участки трубы — чем короче зона поиска, тем дешевле каждая скважина.',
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
          lastMessage: 'Должен остаться хотя бы один участок для бурения.',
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
        'Этап 2: Ищите самый глубокий острый угол на пунктирном прогнозе и бурите туда — за точный выбор скидка 20%.',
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
          ? `Минимум найден уверенно!${res.precisionHit ? ' Точный выбор (−20% скидка)!' : ''} Можно переходить к террасе.`
          : res.precisionHit
            ? `Точное попадание в самую низкую точку прогноза (−20% к цене)! Лучшая глубина: ${res.state.f_best.toFixed(1)}.`
            : `Скважина пробурена (без скидки): отметка ${s.toFixed(1)} м, лучшая стоимость ${res.state.f_best.toFixed(1)}.`),
    };
    this.emit();
  }

  private buildAnnealContext(): AnnealContext {
    const order = this.state.activeOrder!;
    const truth = this.state.truth!;
    const padCell = this.state.cells.find((c) => c.id === this.state.padCellId);
    const sum = padCell
      ? summarizeRegion(truth, padCell.x0, padCell.x1, padCell.y0, padCell.y1)
      : null;
    const padSuitability = sum ? sum.minG : 40;
    const surcharge = this.state.aco?.pipeSurcharge ?? 0;
    return {
      padSuitability,
      g0: order.g0,
      acoPathCost: this.state.aco?.bestCost ?? 100,
      budgetSavings: Math.max(0, this.state.B_rem - surcharge - order.F),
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
        'Этап 3: Пока печь горячая, перестановки легко ломают слабую сборку. Закрепите удачный блок (клик) и плавно остудите схему до ≤ 8°.',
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
      lastMessage: `Закреплено блоков: ${next.modules.filter((m) => m.locked).length}/${maxLocks}.`,
    };
    this.emit();
  }

  heatOrCool(multiplier: number): void {
    if (!this.state.annealing) return;
    if (multiplier > 1 && this.state.annealing.reheatsLeft <= 0) {
      this.state = { ...this.state, lastMessage: 'Лимит подогрева печи исчерпан!' };
      this.emit();
      return;
    }
    const next = adjustTemperature(this.state.annealing, multiplier);
    this.state = {
      ...this.state,
      annealing: next,
      lastMessage:
        multiplier > 1
          ? `Подогрев до ${next.temperature}°: схема снова готова делать рискованные шаги ради новой связки.`
          : `Охлаждение до ${next.temperature}°: алгоритм стал осторожнее и закрепляет результат.`,
    };
    this.emit();
  }

  runAnnealStep(): void {
    const order = this.state.activeOrder;
    if (!order || !this.state.annealing) return;
    if (this.state.annealing.stepCount >= this.state.annealing.maxSteps) {
      this.state = {
        ...this.state,
        lastMessage: `Лимит циклов (${this.state.annealing.maxSteps}/${this.state.annealing.maxSteps}) исчерпан. Отправьте схему на проверку.`,
      };
      this.emit();
      return;
    }
    const context = this.buildAnnealContext();
    const rng = createRng(order.seed + this.state.annealing.stepCount * 53 + 9);
    const next = annealStep(this.state.annealing, context, rng, 5);
    this.state = {
      ...this.state,
      annealing: next,
      lastMessage: `Цикл ${next.stepCount}/${next.maxSteps} (5 попыток): нагрузка ${next.currentEnergy} (цель ≤ ${next.targetEnergy}), температура ${next.temperature}°.`,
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
        : 'Обнаружены замечания по проекту. Изучите отчёт проверки.',
    };
    this.emit();
  }

  retryFromValidation(target: 'GEOLOGIST' | 'ANNEALING'): void {
    if (!this.state.upgrades.validation_retry || this.state.retryUsed) return;
    if (this.state.validation?.allPass) return;
    const nextAnnealing =
      target === 'ANNEALING' && this.state.annealing
        ? {
            ...this.state.annealing,
            maxSteps: Math.max(this.state.annealing.maxSteps, this.state.annealing.stepCount + 4),
            reheatsLeft: Math.max(1, this.state.annealing.reheatsLeft),
          }
        : this.state.annealing;
    this.state = {
      ...this.state,
      screen: target,
      annealing: nextAnnealing,
      retryUsed: true,
      validation: null,
      lastMessage: 'Повторная попытка активирована: поправьте проект с текущим бюджетом.',
    };
    this.emit();
  }

  confirmValidationResult(): void {
    const order = this.state.activeOrder;
    const validation = this.state.validation;
    if (!order || !validation) return;

    const surcharge = this.state.aco?.pipeSurcharge ?? 0;
    const deltaCredits = computeReward(
      order,
      this.state.B_rem,
      validation.allPass,
      this.state.level,
      surcharge,
    );
    const nextCredits = applyCreditsDelta(this.state.credits, deltaCredits, validation.allPass);
    const finalEnergy = this.state.annealing?.currentEnergy ?? 0;
    const xpGain = computeXpGain(
      order.tier,
      validation.allPass,
      finalEnergy,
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
            energy: finalEnergy,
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
        : `Заказ не принят (${deltaCredits} кр., +${xpGain} XP опыта).`,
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
