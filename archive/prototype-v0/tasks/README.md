# tasks/ — очередь задач для Codex

Выполнять строго по порядку: 00 → 01 → 02 → … → 09.
Одна задача = один PR. После каждой — `npm test` зелёный.

## Как запускать

В корне проекта, из Codex:

    read AGENTS.md, then execute tasks/00-bootstrap.md

Дождаться зелёного `npm test`. Коммит. Следующая задача.

Если задача блокер — не переходить к следующей. См. «Стоп-сигналы» в
`AGENTS.md`.

## Список

| # | Файл | Что делает |
|---|------|------------|
| 00 | `00-bootstrap.md`          | Скелет Vite+TS, токены, пустой экран |
| 01 | `01-types.md`              | Все типы в `core/types.ts`, `core/index.ts` |
| 02 | `02-soil-territory.md`     | f(x), g(x), L, x_true, f_min, rng |
| 03 | `03-cartographer.md`       | Сужение сетки, cellsToIntervals |
| 04 | `04-geologist.md`          | Цены, конусы, seed, шаг Пиявского |
| 05 | `05-economy-orders.md`     | generateOrder, тир-параметры, computeReward |
| 06 | `06-validation-progression.md` | Валидация, XP, уровни, улучшения |
| 07 | `07-state-machine.md`      | store, GameState, actions |
| 08 | `08-ui-screens.md`         | Все 7 экранов + компоненты |
| 09 | `09-metrics-harness.md`    | Симуляции и гейты `docs/METRICS.md` |

## Параллелить

После 01 задачи 02..06 независимы и могут идти в отдельных ветках.
07 требует 01–06. 08 требует 07. 09 требует 01–08.
