# 02. soil & territory

## Цель

f(x), L, x_true, f_min (модуль `soil`), g(x) (модуль `territory`),
детерминированный `mulberry32` (модуль `rng`).

## Читать

- `AGENTS.md`
- `docs/ALGORITHMS.md` (секции f(x), g(x))
- `docs/DATA_MODELS.md`

## Файлы задачи

- `src/core/rng.ts`
- `src/core/soil.ts`
- `src/core/territory.ts`
- `src/core/index.ts` (дописать `export *`)
- `test/rng.test.ts`
- `test/soil.test.ts`

## Сигнатуры

```ts
// rng.ts
export function mulberry32(seed: number): () => number;

// territory.ts
export function g(x: number, W: number, phi: number): number;

// soil.ts
export interface SoilModel {
  control: ControlPoint[];
  L: number;
  x_true: number;
  f_min: number;
}
export function soilValue(control: ControlPoint[], x: number): number;
export function buildSoil(seed: number, tier: Tier, W: number): SoilModel;
```

## Требования

- `mulberry32` — стандартная реализация.
- `g(x, W, phi) = 100·(0.5 + 0.5·sin(2πx/W + phi))` дословно.
- `soilValue` — кусочно-линейная интерполяция по `control`.
- `buildSoil`: K=16 контрольных точек по формуле из docs, ψ по тиру,
  глобальный минимум = 10, 1–2 локальных = 30, остальные ≥ 40.
  `x_true` и `f_min` — по сетке 1024 точки. `L` — по формуле;
  если `L < 0.01`, положить `L = 0.01`.
- Локальные минимумы выбираются детерминированно через `mulberry32(seed)`.

## Критерии приёмки

- [ ] `rng(42)` и `rng(42)` дают одинаковую последовательность.
- [ ] `buildSoil(42, 1, 100).f_min === 10` (с точностью EPS).
- [ ] `soilValue(control, x_true) === f_min` (с точностью EPS).
- [ ] `g(0, 100, 0) === 50`, `g(50, 100, 0) === 100` (проверить вручную).
- [ ] `g(25, 100, 0)` соответствует формуле.

## Что НЕ делать

- Не менять формулу f/g.
- Не использовать `Math.random()`.
- Не тянуть данные извне.
