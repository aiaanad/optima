import type { Contract } from '../campaign/types';
import type { GridCell, AcoState, Interval, KnownPoint } from '../../../prototype/src/core/types';
import { probeCell, rootCellId } from '../../../prototype/src/core/terrain';
import { playerNarrow } from '../../../prototype/src/core/cartographer';
import { addAcoBeacon } from '../../../prototype/src/core/aco';
import { isInsideIntervals } from '../../../prototype/src/core/geologist';
import { terrain, route, unroll, index, cellId } from '../core/route';
import { estimate, free, ground, ends, money, quote } from '../core/profile';
import { type Board, cycle, energy, heat, initBoard, lock, valid } from '../core/board';

export function begin(c: Contract, kit: number[]) {
  const { base, zones, g, sources } = terrain(c);
  return {
    base,
    zones,
    g,
    sources,
    source: sources[0]!,
    kit,
    active: [] as GridCell[],
    selected: [] as number[],
    budget: c.budget,
    probes: 4 + (kit.includes(0) ? 3 : 0),
    waves: c.waves + (kit.includes(3) ? 5 : 0),
    depth: 0,
    pad: null as GridCell | null,
    aco: null as AcoState | null,
    initial: [] as Interval[],
    kept: [] as Interval[],
    stage: 'map',
    known: [] as KnownPoint[],
    board: null as Board | null,
    scan: false,
    retry: false,
    report: null as {
      checks: boolean[];
      pass: boolean;
      min: number;
      minima: number[];
      error: number;
      curve: KnownPoint[];
    } | null,
    notice: '',
    explored: false,
  };
}
export type Attempt = ReturnType<typeof begin>;
export const remaining = (c: Contract, a: Attempt) =>
  free(a.budget, c.mount, a.aco?.pipeSurcharge ?? 0);
export const best = (a: Attempt) => [...a.known].sort((x, y) => x.f - y.f)[0]!;
export const limit = (c: Contract, a: Attempt) => c.cycles + Number(a.kit.includes(8));
export const mapCost = (a: Attempt) => (a.depth === 0 && a.kit.includes(1) ? 0 : 8);
export const clean = (p: GridCell, g: number) => !p.rock && !p.subRock && (p.suitability ?? 0) >= g;
function validate(c: Contract, a: Omit<Attempt, 'report'>) {
  const { aco, pad, board: b } = a;
  if (!aco || !pad || !b) throw Error('Незавершённый проект');
  const p = ground(c, aco.bestPathPoints, a.initial),
    s = [...a.known].sort((x, y) => x.f - y.f)[0]!.s;
  const checks = [
    free(a.budget, c.mount, aco.pipeSurcharge) >= 0,
    p.assess(s, c.tolerance),
    clean(pad, a.g) &&
      aco.bestPathIds[0] === cellId(a.source) &&
      aco.bestPathIds.at(-1) === rootCellId(pad.id) &&
      a.zones.includes(index(pad.id)) &&
      isInsideIntervals(s, a.kept),
    valid(b) && b.temp <= 8 && energy(b) <= c.target && b.cycles > 0,
  ];
  return {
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
export function act(c: Contract, a: Attempt, cmd: string, n: number) {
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
  if (a.stage === 'map') {
    if (cmd === 'probe' && !a.depth) {
      const b = a.base[n];
      if (!b || b.rock) return warn('Выберите грунт без скалы.');
      if (!b.probed) {
        const cost = a.probes ? 0 : 2;
        if (a.budget < cost) return warn('Не хватает на зонд.');
        a.budget -= cost;
        a.probes = Math.max(0, a.probes - 1);
        a.base = probeCell(a.base, terrain(c).truth, b.id, a.g, has(0));
      }
      if (!a.zones.includes(n))
        return warn(
          'Прочность ' +
            a.base[n]!.suitability +
            ' · опасных соседей ' +
            a.base[n]!.hazardCount +
            '. Для стройки нужен контур заявки.',
        );
      a.selected = a.selected.includes(n) ? a.selected.filter((x) => x !== n) : [...a.selected, n];
    }
    if (cmd === 'resurvey') {
      a.active = [];
      a.selected = [];
      a.depth = 0;
      return;
    }
    if (cmd === 'narrow' && a.depth < 2) {
      if (!a.selected.length) return warn('Сначала отметьте хотя бы одну область.');
      if (c.regions > 1 && a.selected.length < c.regions)
        return warn('Отметьте все контуры. Выбор участков будет в смете.');
      if (a.budget < mapCost(a)) return warn('Не хватает на уточнение.');
      a.budget -= mapCost(a);
      const cells = a.depth ? a.active : a.base.filter((b) => a.selected.includes(index(b.id)));
      a.active = playerNarrow(
        cells,
        cells.map((x) => x.id),
        8,
        terrain(c).truth,
        a.g,
      );
      if (a.depth) a.active.sort((x, y) => index(x.id) - index(y.id) || x.y0 - y.y0 || x.x0 - y.x0);
      a.depth++;
    }
    if (cmd === 'pad') {
      const p = a.active[n];
      if (!p || p.rock) return warn('В скале нельзя закрепить террасу.');
      if (!clean(p, a.g) && c.id === 1)
        return warn('Нужен чистый квадрат с прочностью от ' + a.g + '.');
      a.pad = p;
      a.stage = 'pipe';
      flow(c, a);
    }
    return;
  }
  if (a.stage === 'pipe' && a.pad && a.aco) {
    if (cmd === 'returnMap') {
      a.aco = null;
      a.stage = 'map';
      a.explored = false;
      a.pad = null;
      a.initial = [];
      a.kept = [];
      return;
    }
    if (cmd === 'source' && a.sources.includes(n) && n !== a.source) {
      a.source = n;
      a.aco = null;
      a.explored = false;
      flow(c, a);
      return;
    }
    if (cmd === 'beacon' && a.base[n] && !a.base[n]!.rock)
      a.aco = addAcoBeacon(a.aco, cellId(n), has(3) ? 3 : 2);
    if (cmd === 'wave' && a.waves > 0) {
      a.waves--;
      flow(c, a, true, !!n);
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
      const p = ground(c, a.aco.bestPathPoints, a.initial);
      a.known = ends(a.kept).map((s) => ({ s, f: p.value(s) }));
      a.budget = money(a.budget - cost);
      a.stage = 'geo';
    }
    return;
  }
  if (a.stage === 'geo' && a.aco && a.pad) {
    if (cmd === 'drill' || cmd === 'scan') {
      if (!isInsideIntervals(n, a.kept) || !Number.isFinite(n))
        return warn('Выберите точку внутри оставленных участков.');
      if (a.known.some((p) => Math.abs(p.s - n) < 0.0001)) return warn('Здесь уже есть замер.');
      const scan = cmd === 'scan';
      if (scan ? !has(2) || a.scan : a.known.length - Number(a.scan) >= c.holes)
        return warn('Лимит проб исчерпан.');
      const { cost, hit } = quote(c, a.kept, a.known, a.kit, n);
      if (!scan && a.budget < cost) return warn('Нет средств на пробу. Повторите вылазку.');
      if (scan) a.scan = true;
      else a.budget = money(a.budget - cost);
      a.known.push({ s: n, f: ground(c, a.aco.bestPathPoints, a.initial).value(n) });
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
    if (cmd === 'lock') {
      a.board = lock(b, n);
      if (b === a.board) warn('Снимите прежний LOCK.');
    }
    if (cmd === 'cycle') a.board = cycle(b, c.seed, limit(c, a));
    if (cmd === 'heat') a.board = heat(b, !!n);
    if (cmd === 'submit') {
      a.report = validate(c, a);
      a.stage = 'report';
    }
  }
}
function flow(c: Contract, a: Attempt, again = false, explore = false) {
  const r = route(c, a.active, a.source, a.pad!, again ? (a.aco ?? undefined) : undefined, explore);
  a.aco = r;
  a.initial = unroll(r.bestPathPoints, a.active);
  a.kept = a.initial.slice();
  if (!a.initial.length) a.notice = 'Нет доступной опоры. Запустите новую волну.';
}
