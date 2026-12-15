# 09. metrics harness

## Цель

Автоматическая проверка метрик из `docs/METRICS.md` на 200 прогонах тира 1.

## Читать

- `AGENTS.md`
- `docs/METRICS.md`

## Файлы задачи

- `test/metrics.test.ts`

## Требования

Один тест-файл. Внутри — две функции-стратегии, симулирующие полный проход
по core (без UI, без store):

```ts
function runGreedy(seed: number, tier: 1): SimResult;
function runRandom(seed: number, tier: 1): SimResult;
```

`SimResult` содержит: `success: boolean`, `nSteps`, `boreholes`, `pruned:
boolean`, `converged: boolean`, `bRemMinusF`, `failBudget`, `failAccuracy`.

Стратегии:

- **greedy**:
  - Картограф: до 3 шагов, оставляя бюджет на Геолога (3 × 5 = 15,
    `B_rem ≈ 85`). Не более 4 шагов.
  - Прореживание: не прореживать (kept = D_j).
  - Геолог: seedEndpoints, затем stepPijavsky до `converged` или `B_rem <
    цена следующей скважины`.
  - Валидация: `validate()`.
- **random**:
  - Картограф: шагать с p=0.5 (mulberry32).
  - Прореживание: каждый D_j оставить с p=0.7.
  - Геолог: seedEndpoints, затем до 10 шагов; на каждом шаге вместо
    `x_new` из формулы брать `a + rng()·(b−a)` внутри выбранного интервала
    (но `coneR` считать по формуле — только выбор точки случайный).
  - Валидация: `validate()`.

## Проверки (expect)

Использовать выборку 200 прогонов с seed = 1..200. Считать проценты и
средние, затем `expect` на границы из `docs/METRICS.md`.

- [ ] `successGreedy / 200 > 0.70`.
- [ ] `successRandom / 200 < 0.20`.
- [ ] `convergedAmongSuccessGreedy / successGreedy > 0.80`.
- [ ] `avgNSteps in [2, 4]`.
- [ ] `avgBoreholes in [4, 8]`.
- [ ] `pruneRate > 0.30` (для random-стратегии: доля заказов, где 0 < kept < D_j).
- [ ] `avgSavings in [0, 15]`.
- [ ] `failBudgetShare in [0.20, 0.40]`.
- [ ] `failAccuracyShare in [0.20, 0.40]`.

Если какой-то гейт не проходит — не подкручивать формулы. См.
«Стоп-сигналы» в `AGENTS.md`.

## Что НЕ делать

- Не использовать `Math.random()`.
- Не использовать store/UI (только core).
- Не менять алгоритмы ради метрик.
