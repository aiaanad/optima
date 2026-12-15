# Задача 04 — Прореживание и Геолог (метод Пиявского–Шуберта)

## Читать перед работой
`prototype/AGENTS.md`, `prototype/docs/ALGORITHMS.md` (раздел 3), `prototype/docs/ECONOMY.md`.

## Файлы
* `prototype/src/core/geologist.ts`
* `prototype/src/core/index.ts`
* `prototype/test/core.test.ts`

## Что сделать
1. `boreholePrice(k, keptD, W, upgrades)` по формуле `p0 · (1 + α_p · k) · (1 + β_p · Σ|D_j| / W)` со скидкой апгрейда `lipschitz_gauge`.
2. `seedEndpoints(keptD, ...)` — бурение левого и правого концов каждого интервала с контролем бюджета.
3. `computeIntervalsState(known, keptD, L)` — расчёт `R_i` и `xStar = clamp(...)` для каждого подинтервала.
4. `playerDrill(state, s, evalFn)` — ручное бурение игроком внутри `keptD_j` (запрет вне интервалов) и `solverStep(state, evalFn)` — шаг по `argmin R_i` с авто-стопом `R_min ≥ f_best − ε`.

## Проверка
Тесты на `clamp`, запрет бурения вне `{D_j}`, монотонное обновление `f_best`, срабатывание `converged` и рост цены при широком `Σ|D_j|`.
