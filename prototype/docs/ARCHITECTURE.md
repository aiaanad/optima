# ARCHITECTURE — слои и переходы экранов

## Слои
* `prototype/src/core/` — чистые детерминированные функции (никакого DOM, `localStorage`, импортов из `state/` или `ui/`).
  * `rng.ts` — mulberry32.
  * `types.ts`, `index.ts`.
  * `terrain.ts` — генерация 2D-карты (`G`, скалы, гарантированный коридор, скрытое `F`), зондирование.
  * `cartographer.ts` — 2D-сужение с сохранением `K` подобластей, `solverNarrow`.
  * `aco.ts` — граф проходимости, шаги колонии, маяки, развёртка пути `2D → 1D` в `f(s)` и `{D_j}`.
  * `geologist.ts` — цена скважины `p_k`, `seedEndpoints`, `playerDrill`, `solverStep` Пиявского.
  * `annealing.ts` — `5×5` раскладка террасы, энергия `E`, `annealStep`, `solverAnneal`.
  * `economy.ts`, `orders.ts`, `validation.ts`, `progression.ts`.
* `prototype/src/state/` — реактивный стор (`store.ts`, `gameState.ts`, `persistence.ts` с `localStorage` и безопасным сбросом).
* `prototype/src/ui/` — глупый рендер без формул, компоненты и экраны.

## Машина состояний (экраны)
`WORKSHOP` → `ORDER_CARD` → `CARTOGRAPHER` → `PRUNE` → `GEOLOGIST` → `ANNEALING` → `VALIDATION` → `RESULT` → `WORKSHOP`.

Особый переход: с `VALIDATION` при наличии апгрейда `validation_retry` (и `!retryUsed`) игрок может один раз вернуться в `GEOLOGIST` или `ANNEALING` без штрафа.

## Правило изоляции спойлеров
`state` хранит `truth: OrderGroundTruth`, но селектор `getUiSnapshot(state)` возвращает объект, в котором `truth` заменён на `null` на всех экранах кроме `VALIDATION` и `RESULT`.

## Производительность и визуал
* Только SVG + HTML/CSS (без `<canvas>`).
* Никаких сторонних библиотек графиков или анимаций.
* Переходы и обновления графика `≤ 150 мс`.
