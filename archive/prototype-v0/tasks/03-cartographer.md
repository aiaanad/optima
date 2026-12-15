# 03. cartographer

## Цель

Шаг адаптивного сужения равномерной сетки и преобразование ячеек в набор
связных интервалов {D_j}.

## Читать

- `AGENTS.md`
- `docs/ALGORITHMS.md` (секция Картограф)

## Файлы задачи

- `src/core/cartographer.ts`
- `src/core/index.ts` (дописать export)
- `test/cartographer.test.ts`

## Сигнатуры

```ts
export function initialCells(N: number, W: number): Cell[];
export function cartographerStep(
  active: Cell[], W: number, phi: number,
  zone: { left: number; right: number }, g0: number,
): Cell[];
export function cellsToIntervals(cells: Cell[]): Interval[];
```

## Требования

- `initialCells(64, 100)` → 64 равных ячеек `[i·W/N, (i+1)·W/N]`.
- `cartographerStep`:
  - score = g(центр, W, phi) для каждой ячейки;
  - kept = ячейки, полностью входящие в zone И score ≥ g0;
  - если len(kept) < 2 — top-2 ячеек в zone по score;
  - split each kept на 2 равные;
  - вернуть refined.
- `cellsToIntervals`: отсортировать по x0, слить смежные (|x1_i − x0_{i+1}| <
  1e-9) в один интервал; несмежные — раздельно.

## Критерии приёмки

- [ ] initialCells(64, 100).length === 64.
- [ ] initialCells(64, 100)[0].x0 === 0, [63].x1 === 100.
- [ ] step() с широкой зоной и g0=0 → удвоение числа ячеек, все внутри [0,100].
- [ ] step() с узкой зоной и высоким g0 → ≥2 ячеек, все в zone.
- [ ] cellsToIntervals([{0,2},{2,4},{6,8}]) → [{0,4},{6,8}].

## Что НЕ делать

- Не учитывать B_rem/C_map в этом модуле (это дело state).
- Не возвращать один интервал, если их должно быть несколько.
