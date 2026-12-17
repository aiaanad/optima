import { it, expect } from 'vitest';
import { profile, free, forecasts } from '../src/core/profile';
import { unroll } from '../src/core/route';
import { initBoard, valid, energy, cycle, lock, solverAnneal } from '../src/core/board';
const path = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
];
const d = [
  { x0: 1, x1: 3 },
  { x0: 7, x1: 9 },
];
it('пустая трасса, один и два участка без общей оболочки', () => {
  const cells = d.map((i) => ({ ...i, y0: -1, y1: 1, rock: false }));
  expect(unroll(path, [])).toEqual([]);
  expect(unroll(path, cells.slice(0, 1))).toEqual(d.slice(0, 1));
  expect(unroll(path, cells)).toEqual(d);
  expect(free(133, 30, 16)).toBe(87);
});
it('равные минимумы на границах разрыва, односторонний наклон', () => {
  const p = profile(path, d, [{ x: 5, y: 0, floor: 1 }]);
  expect(p.minima).toEqual([3, 7]);
  expect(p.assess(3, 0.016)).toBe(true);
  expect(p.assess(7, 0.016)).toBe(true);
  expect(p.assess(5, 0.016)).toBe(false);
  expect(p.assess(2.94, 0.016)).toBe(false);
  expect(
    forecasts(
      [
        { s: 1, f: 100 },
        { s: 3, f: 0 },
      ],
      d,
    )[0]!.xStar,
  ).toBeLessThan(3);
});
it('маска, двойной ввод без двойного бонуса, LOCK и два расписания', () => {
  const b = initBoard(5, ['DESALINATOR', 'SOLAR'], [0, 2], [8, 9], {
    padSuitability: 90,
    g0: 60,
    acoPathCost: 60,
    budgetSavings: 0,
    bestSoilCost: 12,
    preheatBonus: false,
  });
  b.modules[0] = { ...b.modules[0]!, row: 0, col: 1 };
  b.modules[1] = { ...b.modules[1]!, row: 3, col: 3 };
  expect(energy(b)).toBe(energy({ ...b, inputs: [0] }));
  expect(energy({ ...b, rocks: [1] })).toBe(Infinity);
  expect(lock(b, 8)).toBe(b);
  const held = lock(b, 1);
  let cur = held;
  for (let i = 0; i < 12; i++) {
    cur = cycle(cur, 15, 10);
    expect(valid(cur)).toBe(true);
    expect(cur.modules[0]).toEqual(held.modules[0]);
  }
  expect(cur.cycles).toBe(10);
  expect(solverAnneal(held, 15).cycles).toBe(14);
});
