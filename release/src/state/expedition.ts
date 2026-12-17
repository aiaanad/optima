import { requirements, uncertainty, supported } from '../core/criteria';
import { shift } from '../core/board';
import type { Contract } from '../campaign/types';
import type { GridCell, AcoState, Interval, KnownPoint } from '../../../prototype/src/core/types';
import { probeCell, rootCellId } from '../../../prototype/src/core/terrain';
import { clean, maxBeacons, surveyAction } from './cartographer';
import { isCellInZone } from '../../../prototype/src/core/cartographer';
import { addAcoBeacon, setAcoMode } from '../../../prototype/src/core/aco';
import { isInsideIntervals } from '../../../prototype/src/core/geologist';
import { terrain, route, unroll, index, cellId } from '../core/route';
import { estimate, free, ground, ends, money, quote } from '../core/profile';
import { type Board, cycle, energy, heat, initBoard, lock, valid } from '../core/board';

export function begin(c: Contract, kit: number[], legacy = false, classic = legacy) {
  const { base, zone, keepLimit, probes, g, sources } = terrain(c);
  return {
    rules: requirements(classic ? 0 : c.id),
    classic,
    moving: -2,
    base,
    zone,
    keepLimit,
    parts: [] as number[],
    tool: 0,
    g,
    sources,
    source: sources[0]!,
    kit,
    active: [] as GridCell[],
    selected: [] as number[],
    budget: c.budget,
    ledger: [] as { label: string; cost: number }[],
    events: [] as string[],
    pins: [] as number[],
    probes: (legacy ? 4 : probes) + (kit.includes(0) ? 3 : 0),
    waves: c.waves + (kit.includes(3) ? 5 : 0),
    depth: 0,
    pad: null as GridCell | null,
    aco: null as AcoState | null,
    replay: null as { prev: AcoState; explore: boolean; count: number } | null,
    scout: null as { i: number; band: number } | null,
    routeSilt: [] as number[],
    initial: [] as Interval[],
    kept: [] as Interval[],
    stage: 'map',
    known: [] as KnownPoint[],
    board: null as Board | null,
    scan: false,
    retry: false,
    report: null as {
      checks: boolean[];
      slope: number;
      gentle: boolean;
      precise: boolean;
      pass: boolean;
      min: number;
      minima: number[];
      error: number;
      curve: KnownPoint[];
    } | null,
    notice: '',
    explored: false,
    estimating: false,
  };
}
export type Attempt = ReturnType<typeof begin>;
export const remaining = (c: Contract, a: Attempt) =>
  free(a.budget, c.mount, a.aco?.pipeSurcharge ?? 0);
export const best = (a: Attempt) => [...a.known].sort((x, y) => x.f - y.f)[0]!;
export const limit = (c: Contract, a: Attempt) => c.cycles + Number(a.kit.includes(8));
export { clean } from './cartographer';
function validate(c: Contract, a: Omit<Attempt, 'report'>) {
  const { aco, pad, board: b } = a;
  if (!aco || !pad || !b) throw Error('Незавершённый проект');
  const p = ground(c, aco.bestPathPoints, a.initial, a.classic),
    s = [...a.known].sort((x, y) => x.f - y.f)[0]!.s;
  const checks = [
    free(a.budget, c.mount, aco.pipeSurcharge) >= 0,
    p.assess(s, c.tolerance) && (!a.rules.gap || uncertainty(a) <= a.rules.gap),
    clean(pad, a.g) &&
      aco.bestPathIds[0] === cellId(a.source) &&
      aco.bestPathIds.at(-1) === rootCellId(pad.id) &&
      isCellInZone(pad, a.zone) &&
      isInsideIntervals(s, a.kept),
    (!a.rules.anchor || supported(b)) &&
      valid(b) &&
      b.temp <= 8 &&
      energy(b) <= c.target &&
      b.cycles > 0,
  ];
  return {
    ...p.audit(s, c.tolerance),
    checks,
    pass: checks.every(Boolean),
    min: p.min,
    minima: p.minima,
    error: money(p.value(s) - p.min),
    curve: Array.from({ length: 301 }, (_, i) => ({
      s: (p.W * i) / 300,
      f: p.value((p.W * i) / 300),
    })),
  };
}
export function drillOffer(c: Contract, a: Attempt, s: number, scan = false) {
  const { cost, hit } = quote(c, a.kept, a.known, a.kit, s);
  let error = '';
  if (!Number.isFinite(s) || !isInsideIntervals(s, a.kept))
    error = 'Выберите точку внутри оставленных участков.';
  else if (a.known.some((p) => Math.abs(p.s - s) < 0.0001)) error = 'Здесь уже есть замер.';
  else if (scan ? !a.kit.includes(2) || a.scan : a.known.length - Number(a.scan) >= c.holes)
    error = 'Лимит проб исчерпан.';
  else if (!scan && a.budget < cost) error = 'Нет средств на пробу. Повторите вылазку.';
  return { cost: scan ? 0 : cost, hit, error };
}

export function act(c: Contract, a: Attempt, cmd: string, n: number, legacy = false) {
  const prev = a.budget,
    previousBoard = a.board,
    old = a.aco,
    count = a.base.filter((x) => x.probed).length,
    holes = a.known.length;
  if (cmd === 'pin' && a.base[n]) {
    a.pins = a.pins.includes(n) ? a.pins.filter((i) => i !== n) : [...a.pins, n];
    return;
  }
  applyAction(c, a, cmd, n, legacy);
  const cost = money(prev - a.budget);
  const opened = a.base.filter((x) => x.probed).length - count;
  const label =
    cmd === 'pay'
      ? 'Края'
      : cmd === 'drill'
        ? 'Проба ' + n.toFixed(2) + ' м'
        : cmd === 'narrow'
          ? 'Деление'
          : 'Зонд и ремонт';
  if (cost) a.ledger.push({ label, cost });
  if (opened) a.events.push('Открыто клеток +' + opened + ' · расходы ' + cost + ' кр.');
  if (a.aco && old && a.aco !== old && cmd === 'wave') {
    const diff = money(a.aco.bestCost - old.bestCost),
      mud = a.aco.pipeSurcharge - old.pipeSurcharge;
    a.events.push(
      'Изменение цены пути ' +
        (diff > 0 ? '+' : '') +
        diff +
        ' · изменение доплаты ' +
        (mud > 0 ? '+' : '') +
        mud +
        ' кр.',
    );
  }
  if (a.known.length > holes)
    a.events.push(
      'Замеры ' +
        a.known.length +
        ' · лучшая стоимость ' +
        money(best(a).f) +
        ' · расход ' +
        cost +
        ' кр.',
    );
  if (a.board && (cmd === 'cycle' || cmd === 'single' || cmd === 'heat' ||
      (cmd === 'move' && a.board !== previousBoard)))
    a.events.push('Нагрузка ' + energy(a.board!) + ' · температура ' + a.board!.temp + '°');
}
function applyAction(c: Contract, a: Attempt, cmd: string, n: number, legacy = false) {
  a.notice = '';
  const has = (id: number) => a.kit.includes(id);
  const warn = (s: string) => {
    a.notice = s;
  };
  if (a.stage === 'report' && cmd === 'retry' && has(7) && !a.retry && !a.report?.pass) {
    a.retry = true;
    a.report = null;
    a.stage = n ? 'geo' : 'board';
    return;
  }
  if (a.stage === 'map' || a.stage === 'pipe') {
    if (surveyAction(c, a, cmd, n, legacy)) {
      flow(c, a, legacy);
      return;
    }
  }
  if (a.stage === 'pipe' && a.pad && a.aco) {
    if (cmd === 'echo' && a.estimating && !a.scout && !a.classic && a.initial.length > 1) {
      const iv = a.initial[n];
      if (iv) {
        const f = ground(c, a.aco.bestPathPoints, a.initial).value((iv.x0 + iv.x1) / 2);
        a.scout = { i: n, band: Math.floor(f / 5) * 5 };
      }
      return;
    }
    if (cmd === 'estimate' && a.initial.length) a.estimating = true;
    if (cmd === 'map') a.estimating = false;
    if (cmd === 'mode') a.aco = setAcoMode(a.aco, n ? 'explore' : 'exploit');
    if (cmd === 'source' && a.sources.includes(n) && n !== a.source) {
      a.source = n;
      a.aco = null;
      a.explored = false;
      flow(c, a, legacy);
      return;
    }
    if (cmd === 'beacon' && a.base[n]) {
      if (!legacy && (n === a.source || n === index(a.pad.id)))
        return warn('Поставьте маяк между истоком и площадкой.');
      const cell = a.base[n]!;
      // Не позволяем поставить маяк в скалу, даже если зонд сюда ещё не дошёл.
      const target = cell.probed ? cell : probeCell(a.base, terrain(c).truth, cell.id, a.g)[n]!;
      if (target.rock) return warn('На скале маяк не держится. Выберите другую клетку.');
      a.aco = addAcoBeacon(a.aco, cellId(n), maxBeacons(a));
    }
    if (cmd === 'wave' && a.waves > 0) {
      a.waves--;
      flow(c, a, legacy, true, !!n);
      a.explored ||= !!n;
    }
    if (cmd === 'keep' && a.initial.length > 1) {
      const x = a.initial[n];
      if (x) a.kept = a.kept.includes(x) ? a.kept.filter((v) => v !== x) : [...a.kept, x];
    }
    if (cmd === 'pay') {
      if (!a.kept.length) return warn('Смените маршрут или верните участок.');
      const { cost } = estimate(c, a.kept, a.kit);
      if (remaining(c, a) < cost) return warn('Сократите смету или обойдите ил.');
      const p = ground(c, a.aco.bestPathPoints, a.initial, a.classic);
      a.known = ends(a.kept).map((s) => ({ s, f: p.value(s) }));
      a.budget = money(a.budget - cost);
      a.estimating = false;
      a.stage = 'geo';
    }
    return;
  }
  if (a.stage === 'geo' && a.aco && a.pad) {
    if (cmd === 'drill' || cmd === 'scan') {
      const scan = cmd === 'scan';
      const offer = drillOffer(c, a, n, scan);
      if (offer.error) return warn(offer.error);
      const { cost, hit } = offer;
      if (scan) a.scan = true;
      else a.budget = money(a.budget - cost);
      a.known.push({ s: n, f: ground(c, a.aco.bestPathPoints, a.initial, a.classic).value(n) });
      warn(
        scan ? 'Сканер · бесплатно' : (hit ? 'Точный шаг −20% · ' : 'Скважина · ') + cost + ' кр.',
      );
    }
    if (cmd === 'board') {
      const { modules } = terrain(c),
        p = best(a),
        row = Math.floor(p.s) % 5;
      const inputs = c.inputs === 2 ? [row * 5, ((row + 2) % 5) * 5 + 4] : [row * 5];
      const context = {
        padSuitability: a.pad.suitability ?? 0,
        g0: a.g,
        acoPathCost: a.aco.bestCost,
        budgetSavings: remaining(c, a),
        bestSoilCost: p.f,
        preheatBonus: has(6),
      };
      a.board = initBoard(c.seed * 41 + Math.round(p.s), modules, inputs, c.rocks, context);
      a.stage = 'board';
    }
    return;
  }
  if (a.stage === 'board' && a.board) {
    const b = a.board;
    if (cmd === 'move' && !a.classic) {
      if (n < 0) {
        a.moving = a.moving === -2 ? -1 : -2;
        return;
      }
      if (a.moving === -1) {
        a.moving = n;
        return;
      }
      if (a.moving >= 0) {
        const next = shift(b, a.moving, n);
        if (next === b) warn('Выберите свободную клетку или незакреплённый модуль.');
        a.board = next;
        a.moving = -2;
      }
      return;
    }
    a.moving = -2;
    if (cmd === 'lock') {
      a.board = lock(b, n);
      if (b === a.board) warn('Снимите прежний LOCK.');
    }
    if (cmd === 'cycle' || cmd === 'single')
      a.board = cycle(b, c.seed, limit(c, a), cmd === 'single');
    if (cmd === 'heat') a.board = heat(b, !!n);
    if (cmd === 'submit' && b.partial) return warn('Завершите цикл перед проверкой.');
    if (cmd === 'submit') {
      a.report = validate(c, a);
      a.stage = 'report';
    }
  }
}
function flow(c: Contract, a: Attempt, legacy: boolean, again = false, explore = false) {
  a.replay =
    again && a.aco && !legacy ? { prev: a.aco, explore, count: a.kit.includes(3) ? 10 : 6 } : null;
  const { silt, ...r } = route(
    c,
    a.active,
    a.source,
    a.pad!,
    again ? (a.aco ?? undefined) : undefined,
    explore,
    legacy ? (explore ? 6 : 3) : again ? (a.kit.includes(3) ? 10 : 6) : 2,
  );
  a.scout = null;
  a.routeSilt = silt;
  a.aco = r;
  a.initial = unroll(
    r.bestPathPoints,
    a.active.filter((b) => isCellInZone(b, a.zone)),
  );
  a.kept = a.initial.slice();
  if (!a.initial.length) a.notice = 'Нет доступной опоры. Запустите новую волну.';
}
