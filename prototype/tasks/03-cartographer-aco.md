# Задача 03 — Картограф (сужение K подобластей) + ACO + развёртка 2D → 1D

## Читать перед работой
`prototype/AGENTS.md`, `prototype/docs/ALGORITHMS.md` (разделы 1 и 2).

## Файлы
* `prototype/src/core/cartographer.ts`
* `prototype/src/core/aco.ts`
* `prototype/src/core/index.ts`
* `prototype/test/core.test.ts`

## Что сделать
1. В `cartographer.ts`:
   - `playerNarrow(cells, selectedIds, keepLimit, truth, g0)` — дробит выбранные клетки (до `K`) на `2×2` **как независимый список подобластей** (никакого bounding box!); при выборе неразведанной клетки проверяет `truth.rockGrid` (скрытая скала раскрывается и не дробится в проходимые подклетки);
   - `solverProbeStep` / `solverNarrow` / `solverPickPad` не подглядывают в `c.rock` у неразведанных клеток (`!c.probed`).
2. В `aco.ts`:
   - построение графа проходимых клеток с ценой `c(u, v)` (учитывает `keptFactor`, чтобы сохранённые Картографом области давали более дешёвую трассу водопровода `S → P★`);
   - `initAco`, `addAcoBeacon`, `setAcoMode`, `stepAco(aco, cells, truth, sourceId, padId, rng)` (испарение `ρ`, MMAS-ограничение `τ`, волна 16 муравьёв);
   - `unrollPathTo1D(pathPoints, activeCells, truth, zone, W)` — параметризация дугой `s ∈ [0, W]`, расчёт несвязных интервалов `{D_j}`, оценка скрытой кривой `f(s)` и вычисление `s_true`, `f_min` по 1024 точкам.

## Проверка
Тесты: отсутствие схлопывания двух далёких клеток в bounding box; невозможность обойти скрытую скалу сужением; нахождение ACO валидного пути на 50 сидах; корректное выделение нескольких раздельных интервалов `{D_j}`.
