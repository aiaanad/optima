import type { Contract } from '../campaign/types';
import type { Attempt } from './expedition';
import { isCellInZone, playerNarrow } from '../../../prototype/src/core/cartographer';
import { probeCell } from '../../../prototype/src/core/terrain';
import { C_ROCK_HIT } from '../../../prototype/src/core/economy';
import { index, terrain } from '../core/route';
import type { GridCell } from '../../../prototype/src/core/types';

export { C_ROCK_HIT };
export const clean = (p: GridCell, g: number) =>
  p.probed && !p.rock && !p.subRock && (p.suitability ?? 0) >= g;
export const mapCost = (a: Attempt) => (a.depth === 0 && a.kit.includes(1) ? 0 : 8);
export const probeCost = (a: Attempt) => (a.probes ? 0 : 2);
export const maxBeacons = (a: Attempt) => (a.kit.includes(3) ? 3 : 2);

export function inProbe(i: number, n: number, sonar: boolean) {
  const dx = Math.abs((i % 8) - (n % 8)),
    dy = Math.abs(Math.floor(i / 8) - Math.floor(n / 8));
  return Math.max(dx, dy) <= 1 || (sonar && dx + dy === 2);
}
function probe(c: Contract, a: Attempt, n: number, legacy: boolean) {
  const b = a.base[n];
  if (!b || b.rock) return;
  const sonar = a.kit.includes(0);
  const area = a.base.filter((cell, i) => {
    return !cell.probed && (legacy ? i === n : inProbe(i, n, sonar));
  });
  const { truth } = terrain(c);
  if (area.length) {
    const cost = probeCost(a);
    if (a.budget < cost) {
      a.notice = 'Не хватает на зонд.';
      return;
    }
    a.budget -= cost;
    a.probes = Math.max(0, a.probes - 1);
    for (const cell of area) a.base = probeCell(a.base, truth, cell.id, a.g, legacy && sonar);
    if (a.base[n]!.rock) {
      const repair = Math.min(a.budget, C_ROCK_HIT);
      a.budget -= repair;
      a.notice = 'Удар о скалу. Ремонт −' + repair + ' кр. Соседние клетки исследованы.';
      return;
    }
  } else {
    a.notice = 'Вся окрестность уже открыта. Выберите другую клетку или инструмент «Отбор».';
  }
  if (legacy) {
    // Только для воспроизведения старого журнала, где зонд также отмечал контур.
    const last = index(truth.corridorCellIds.at(-1)!);
    if (n === last || (c.regions > 1 && n === last - 2)) toggle(a, n);
  }
}

function toggle(a: Attempt, n: number) {
  const ids = a.depth ? a.parts : a.selected;
  const cell = (a.depth ? a.active : a.base)[n];
  if (!cell?.probed || cell.rock) {
    a.notice = 'Для отбора нужен исследованный грунт без сплошной скалы.';
    return;
  }
  const pos = ids.indexOf(n);
  if (pos >= 0) ids.splice(pos, 1);
  else if (ids.length < a.keepLimit * (a.depth ? 2 : 1)) ids.push(n);
  else a.notice = 'Достигнут лимит. Снимите отметку с другого участка.';
}

export function clearRoute(a: Attempt) {
  a.aco = null;
  a.replay = null;
  a.routeSilt = [];
  a.stage = 'map';
  a.explored = false;
  a.estimating = false;
  a.pad = null;
  a.initial = [];
  a.kept = [];
}

function narrow(c: Contract, a: Attempt, legacy: boolean) {
  if (a.depth >= 2) return;
  const cells = a.depth ? a.active : a.base;
  const chosen = a.depth ? a.parts : a.selected;
  const ids = cells.filter((_, i) => chosen.includes(i) || (legacy && a.depth)).map((b) => b.id);
  if (!ids.length || (legacy && !a.depth && ids.length < c.regions)) {
    a.notice = 'Сначала отметьте участки инструментом «Отбор».';
    return;
  }
  if (a.budget < mapCost(a)) {
    a.notice = 'Не хватает на разделение.';
    return;
  }
  a.budget -= mapCost(a);
  a.active = playerNarrow(cells, ids, a.keepLimit, terrain(c).truth, a.g);
  if (a.depth) a.active.sort((x, y) => index(x.id) - index(y.id) || x.y0 - y.y0 || x.x0 - y.x0);
  a.selected = [...new Set(a.active.map((b) => index(b.id)))];
  a.parts = [];
  a.depth++;
  a.tool = 2;
  clearRoute(a);
}

// Инструменты карты остаются доступны до оплаты крайних замеров.
export function surveyAction(c: Contract, a: Attempt, cmd: string, n: number, legacy: boolean) {
  if (cmd === 'tool' && [0, 1, 2, 3].includes(n)) {
    a.tool = n;
    if (n === 3 && !a.pad) a.notice = 'Для маяка сначала выберите площадку P★.';
  }
  if (cmd === 'beacon' && !a.pad) a.notice = 'Сначала выберите площадку P★.';
  if (cmd === 'probe') probe(c, a, n, legacy);
  if (cmd === 'mark' && a.depth < 2) toggle(a, n);
  if (cmd === 'narrow') narrow(c, a, legacy);
  if (cmd === 'returnMap' || cmd === 'resurvey') {
    clearRoute(a);
    a.tool = 2;
    if (cmd === 'resurvey') {
      a.active = [];
      a.selected = [];
      a.parts = [];
      a.depth = 0;
      a.tool = 1;
    }
  }
  if (cmd !== 'pad') return false;
  const p = (a.depth ? a.active : a.base)[n];
  if (!p || !isCellInZone(p, a.zone)) {
    a.notice = 'Площадка должна быть в зоне заказчика.';
    return false;
  }
  if (!p.probed && !a.depth) probe(c, a, n, false);
  const target = a.depth ? p : a.base[n]!;
  if (target.rock || (!clean(target, a.g) && (!legacy || c.id === 1))) {
    a.notice ||= 'Нужна прочность от ' + a.g + ' без скал. Отберите клетку и разделите её.';
    return false;
  }
  if (a.pad?.id === target.id) {
    a.tool = 3;
    return false;
  }
  clearRoute(a);
  if (!a.depth) a.active = [target];
  a.pad = target;
  a.stage = 'pipe';
  a.tool = 3;
  return true;
}
