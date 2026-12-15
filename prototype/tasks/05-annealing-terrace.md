# Задача 05 — Архитектор террасы (Имитация отжига)

## Читать перед работой
`prototype/AGENTS.md`, `prototype/docs/ALGORITHMS.md` (раздел 4), `prototype/docs/DATA_MODELS.md`.

## Файлы
* `prototype/src/core/annealing.ts`
* `prototype/src/core/index.ts`
* `prototype/test/core.test.ts`

## Что сделать
1. Реализовать `initAnnealing(modules, inlet, targetEnergy, contextFromStages1And2, rng)` для сетки `5×5`.
2. Реализовать точную функцию энергии `evaluateTerraceEnergy(modules, inlet, context)` (с защитой `Number.isFinite(context.acoPathCost)`) и чистую функцию `analyzeTerraceLayout(modules, inlet, context)`, возвращающую вклад базы/синергий/этапов 1–2 и список связей (`pipe`, `synergy`, `conflict`) для UI-подсветки без дублирования формул.
3. Реализовать:
   - `toggleModuleLock(state, moduleId, maxLocks)` — заморозка удачного узла игроком;
   - `adjustTemperature(state, factorOrDelta)` — ручной подогрев/охлаждение;
   - `annealStep(state, context, rng, iterations)` — шаги Метрополиса с обновлением `bestModules` / `bestEnergy`;
   - `solverAnneal(state, context, rng)` — эталонный прогон охлаждения до `T_min`.

## Проверка
Тесты на детерминизм по `seed`, соблюдение `locked` модулей, корректный возврат связей синергий и статистически значимое снижение `bestEnergy` на 50 сидах.
