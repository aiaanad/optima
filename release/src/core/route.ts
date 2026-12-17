import { generateOrderPair } from '../../../prototype/src/core/orders';
import { defaultUpgrades } from '../../../prototype/src/core/economy';
import {
  buildInitialCells,
  baseCellId,
  rootCellId,
  parseBaseCoords,
  cellCenter,
} from '../../../prototype/src/core/terrain';
import { initAco, stepAco, setAcoMode } from '../../../prototype/src/core/aco';
import { createRng } from '../../../prototype/src/core/rng';
import type { AcoState, GridCell, Interval, Point2D } from '../../../prototype/src/core/types';
import type { Contract } from '../campaign/types';

export const cellId = (n: number) => baseCellId(Math.floor(n / 8), n % 8);
export function index(id: string) {
  const { row, col } = parseBaseCoords(id);
  return row * 8 + col;
}
export function terrain(c: Contract) {
  const tier = c.id <= 5 ? 1 : c.id <= 10 ? 2 : 3;
  const { truth, publicOrder: o } = generateOrderPair(c.seed, tier, defaultUpgrades());
  const sources = c.sources.length ? c.sources : [index(o.sourceCellId)];
  if (c.id === 17) {
    // Прорези в стенах чередуются. Оба коридора достижимы.
    for (const n of [2, 10, 18, 26, 42, 50, 58, 4, 12, 20, 28, 44, 52, 60]) {
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 4; k++)
          truth.rockGrid[Math.floor(n / 8) * 4 + j]![(n % 8) * 4 + k] = true;
    }
  }
  const base = buildInitialCells(truth, cellId(sources[0]!), o.g0);
  // В прототипе поле rock заполнено и до зондирования. В попытку попадают только открытые данные.
  for (const cell of base) if (!cell.probed) cell.rock = false;
  return {
    truth, base, zone: o.zone, keepLimit: o.keepLimit, probes: o.freeProbesLeft,
    sources, g: o.g0, modules: o.requiredModules,
  };
}
export function route(
  c: Contract,
  active: GridCell[],
  source: number,
  pad: GridCell,
  prev?: AcoState,
  explore = false,
  iterations = prev ? 6 : 2,
) {
  const { truth } = terrain(c);
  const from = cellId(source);
  const a = prev ?? initAco(active, truth, from, pad.id);
  const rng = createRng(prev ? c.seed + a.iterations * 29 + 7 : c.seed * 19 + pad.id.length);
  const next = stepAco(
    setAcoMode(a, explore ? 'explore' : 'exploit'),
    active,
    truth,
    from,
    pad.id,
    rng,
    iterations,
  );
  if (next.bestPathIds.at(-1) === rootCellId(pad.id)) next.bestPathPoints.push(cellCenter(pad));
  const silt = next.bestPathIds.map(index).filter(
    (i) => truth.dragGrid[Math.floor(i / 8)]![i % 8]! > 1.5,
  );
  return { ...next, silt };
}
export function segments(points: Point2D[]) {
  let start = 0;
  return points
    .slice(1)
    .map((b, i) => {
      const a = points[i]!,
        length = Math.hypot(b.x - a.x, b.y - a.y);
      const part = { a, b, length, start };
      start += length;
      return part;
    })
    .filter((p) => p.length > 0);
}
// Точное пересечение отрезков трассы с каждым прямоугольником по отдельности.
export function unroll(
  points: Point2D[],
  cells: Pick<GridCell, 'x0' | 'x1' | 'y0' | 'y1' | 'rock'>[],
): Interval[] {
  const parts: Interval[] = [];
  for (const { a, b, length, start } of segments(points))
    for (const r of cells) {
      if (r.rock) continue;
      let lo = 0,
        hi = 1;
      for (const [x, y, l, h] of [
        [a.x, b.x, r.x0, r.x1],
        [a.y, b.y, r.y0, r.y1],
      ] as const) {
        if (x === y) {
          if (x < l || x > h) hi = -1;
          continue;
        }
        const t = (l - x) / (y - x),
          u = (h - x) / (y - x);
        lo = Math.max(lo, Math.min(t, u));
        hi = Math.min(hi, Math.max(t, u));
      }
      if (hi > lo) parts.push({ x0: start + lo * length, x1: start + hi * length });
    }
  const result: Interval[] = [];
  for (const p of parts.sort((a, b) => a.x0 - b.x0)) {
    const prev = result.at(-1);
    if (prev && prev.x1 + 1e-8 >= p.x0) prev.x1 = Math.max(prev.x1, p.x1);
    else result.push({ ...p });
  }
  return result;
}
