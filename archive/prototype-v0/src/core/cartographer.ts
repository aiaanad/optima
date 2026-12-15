import type { Cell, Interval } from './types';
import { g } from './territory';

const MERGE_EPS = 1e-9;

function center(cell: Cell): number {
  return (cell.x0 + cell.x1) / 2;
}

export function initialCells(N: number, W: number): Cell[] {
  if (!Number.isInteger(N) || N < 1) {
    throw new RangeError('N must be a positive integer');
  }
  if (!Number.isFinite(W) || W <= 0) {
    throw new RangeError('W must be a positive finite number');
  }

  return Array.from({ length: N }, (_, i) => ({
    x0: (i * W) / N,
    x1: ((i + 1) * W) / N,
  }));
}

export function cartographerStep(
  active: Cell[],
  W: number,
  phi: number,
  zone: { left: number; right: number },
  g0: number,
): Cell[] {
  const scored = active.map((cell) => ({
    cell,
    score: g(center(cell), W, phi),
  }));

  let kept = scored.filter(
    ({ cell, score }) =>
      cell.x0 >= zone.left &&
      cell.x1 <= zone.right &&
      score >= g0,
  );

  if (kept.length < 2) {
    kept = scored
      .filter(
        ({ cell }) => cell.x0 >= zone.left && cell.x1 <= zone.right,
      )
      .sort((a, b) => b.score - a.score || a.cell.x0 - b.cell.x0)
      .slice(0, 2);
  }

  return kept.flatMap(({ cell }) => {
    const midpoint = center(cell);
    return [
      { x0: cell.x0, x1: midpoint },
      { x0: midpoint, x1: cell.x1 },
    ];
  });
}

export function cellsToIntervals(cells: Cell[]): Interval[] {
  const sorted = [...cells].sort((a, b) => a.x0 - b.x0 || a.x1 - b.x1);
  const intervals: Interval[] = [];

  for (const cell of sorted) {
    const previous = intervals[intervals.length - 1];
    if (previous !== undefined && Math.abs(previous.x1 - cell.x0) < MERGE_EPS) {
      previous.x1 = Math.max(previous.x1, cell.x1);
    } else {
      intervals.push({ x0: cell.x0, x1: cell.x1 });
    }
  }

  return intervals;
}
