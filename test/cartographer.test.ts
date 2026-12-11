import { describe, expect, it } from 'vitest';
import {
  cartographerStep,
  cellsToIntervals,
  initialCells,
} from '../src/core/cartographer';

describe('cartographer', () => {
  it('creates the requested number of equal-width cells', () => {
    const cells = initialCells(64, 100);

    expect(cells).toHaveLength(64);
    expect(cells[0]).toEqual({ x0: 0, x1: 100 / 64 });
    expect(cells[63]).toEqual({ x0: (63 * 100) / 64, x1: 100 });
  });

  it('splits all qualifying cells in a wide zone', () => {
    const cells = initialCells(64, 100);
    const refined = cartographerStep(
      cells,
      100,
      0,
      { left: 0, right: 100 },
      0,
    );

    expect(refined).toHaveLength(cells.length * 2);
  });

  it('keeps at least two cells inside a narrow zone when available', () => {
    const refined = cartographerStep(
      initialCells(64, 100),
      100,
      0,
      { left: 45, right: 55 },
      100,
    );

    expect(refined.length).toBeGreaterThanOrEqual(2);
    expect(refined.every((cell) => cell.x0 >= 45 && cell.x1 <= 55)).toBe(true);
  });

  it('sorts cells and merges contiguous intervals within tolerance', () => {
    expect(
      cellsToIntervals([
        { x0: 6, x1: 8 },
        { x0: 2, x1: 4 },
        { x0: 0, x1: 2 + 5e-10 },
      ]),
    ).toEqual([
      { x0: 0, x1: 4 },
      { x0: 6, x1: 8 },
    ]);
  });
});
