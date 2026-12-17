import { createRng } from '../../../prototype/src/core/rng';
import {
  evaluateTerraceEnergy,
  metropolisAcceptProb,
  MODULE_CATALOG,
} from '../../../prototype/src/core/annealing';
import type { AnnealContext, ModuleType, PlacedModule } from '../../../prototype/src/core/types';
import { money } from './profile';

export interface Board {
  rocks: number[];
  inputs: number[];
  context: AnnealContext;
  modules: PlacedModule[];
  temp: number;
  cycles: number;
  heats: number;
  log: string[];
  start: number;
  history?: number[];
  partial?: number;
  draws?: number;
}
export const slots = Array.from({ length: 25 }, (_, i) => i);
export const pos = (n: number) => ({ row: Math.floor(n / 5), col: n % 5 });
export const at = (m: PlacedModule) => m.row * 5 + m.col;
export function adjacent(a: number, b: number) {
  return Math.abs(pos(a).row - pos(b).row) + Math.abs((a % 5) - (b % 5)) === 1;
}
export function empty(b: Board) {
  return slots.filter(
    (i) => !b.rocks.includes(i) && !b.inputs.includes(i) && !b.modules.some((m) => at(m) === i),
  );
}
export function valid(b: Board) {
  const used = [...b.rocks, ...b.inputs, ...b.modules.map(at)];
  return (
    b.inputs.length > 0 &&
    used.every((i) => slots.includes(i)) &&
    new Set(used).size === used.length &&
    b.modules.every(
      (m) => m.col >= 0 && m.col < 5 && Number.isInteger(m.col) && Number.isInteger(m.row),
    )
  );
}
export function energy(b: Board) {
  if (!valid(b)) return Infinity;
  const first = b.inputs[0]!;
  const extra = b.modules.filter(
    (m) =>
      m.type === 'DESALINATOR' &&
      !adjacent(at(m), first) &&
      b.inputs.some((i) => adjacent(i, at(m))),
  );
  return money(evaluateTerraceEnergy(b.modules, pos(first), b.context) - 14 * extra.length);
}
export function initBoard(
  seed: number,
  types: ModuleType[],
  inputs: number[],
  rocks: number[],
  context: AnnealContext,
) {
  const rng = createRng(seed);
  const b: Board = {
    rocks,
    inputs,
    modules: [],
    context,
    temp: context.preheatBonus ? 18 : 24,
    cycles: 0,
    heats: 3,
    start: 0,
    log: [],
  };
  if (!valid(b) || types.length > empty(b).length) throw Error('Неверная маска');
  for (const type of types) {
    const pool = empty(b);
    b.modules.push({
      type,
      id: String(b.modules.length),
      locked: false,
      ...pos(pool[Math.floor(rng() * pool.length)]!),
    });
  }
  b.start = energy(b);
  if (!context.preheatBonus) return b;
  return { ...step(b, rng, 5), cycles: 0, log: [], history: [] };
}
export function lock(b: Board, n: number) {
  const m = b.modules.find((x) => at(x) === n);
  if (
    !valid(b) ||
    !m ||
    (!m.locked && b.modules.filter((x) => x.locked).length >= (b.context.preheatBonus ? 2 : 1))
  )
    return b;
  return { ...b, modules: b.modules.map((x) => (m === x ? { ...x, locked: !x.locked } : x)) };
}
export function heat(b: Board, up: boolean) {
  if (up && !b.heats) return b;
  return {
    ...b,
    temp: money(Math.max(0.6, Math.min(40, b.temp * (up ? 1.7 : 0.7)))),
    heats: b.heats - Number(up),
  };
}
function step(input: Board, rng: () => number, n: number) {
  let b: Board = {
    ...input,
    cycles: input.cycles + 1,
    log: input.partial ? [...input.log] : [],
    history: input.history?.length ? [...input.history] : [energy(input)],
  };
  for (let k = 0; k < n; k++) {
    const free = b.modules.filter((m) => !m.locked);
    const m = free[Math.floor(rng() * free.length)];
    if (!m) break;
    const pool = empty(b).concat(free.filter((x) => x !== m).map(at));
    const place = pool[Math.floor(rng() * pool.length)];
    if (place === undefined) break;
    const modules = b.modules.map((x) =>
      x === m ? { ...x, ...pos(place) } : at(x) === place ? { ...x, ...pos(at(m)) } : x,
    );
    const delta = money(energy({ ...b, modules }) - energy(b));
    const accept = delta <= 0 || rng() < metropolisAcceptProb(delta, b.temp);
    if (accept) b = { ...b, modules };
    b.history!.push(energy(b));
    b.log.push(
      MODULE_CATALOG[m.type].short +
        ' ' +
        (at(m) + 1) +
        ' → ' +
        (place + 1) +
        ' · ' +
        (delta > 0 ? '+' : '') +
        delta +
        (accept ? ' ✓' : ' ×'),
    );
    b.temp = money(Math.max(0.6, b.temp * 0.96));
  }
  return b;
}
export function cycle(b: Board, seed: number, limit: number, single = false) {
  if (b.cycles >= limit) return b;
  const rng = createRng(seed + b.cycles * 53 + 9);
  let draws = b.draws ?? 0;
  for (let i = 0; i < draws; i++) rng();
  const partial = b.partial ?? 0,
    count = single ? 1 : 5 - partial;
  const next = step(
    b,
    () => {
      draws++;
      return rng();
    },
    count,
  );
  return partial + count === 5
    ? { ...next, partial: 0, draws: 0 }
    : { ...next, cycles: b.cycles, partial: partial + count, draws };
}
export function shift(b: Board, from: number, to: number) {
  const m = b.modules.find((v) => at(v) === from);
  if (
    !m ||
    m.locked ||
    from === to ||
    !b.heats ||
    b.partial ||
    !b.cycles ||
    !slots.includes(to) ||
    b.inputs.includes(to) ||
    b.rocks.includes(to) ||
    b.modules.some((v) => at(v) === to && v.locked)
  )
    return b;
  const next = heat(
    {
      ...b,
      modules: b.modules.map((v) =>
        v === m ? { ...v, ...pos(to) } : at(v) === to ? { ...v, ...pos(from) } : v,
      ),
    },
    true,
  );
  next.history = [...(b.history ?? []), energy(next)];
  next.log = [
    'Перенос ' + (from + 1) + ' → ' + (to + 1) + ' · Δ ' + money(energy(next) - energy(b)),
  ];
  return next;
}
export function solverAnneal(b: Board, seed: number) {
  const rng = createRng(seed);
  for (let i = 0; i < 14; i++) b = step(b, rng, 14);
  return b;
}
