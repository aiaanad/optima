# Задача 05 — Архитектор террасы (Имитация отжига, Вариант 2)

## Читать перед работой
`prototype/AGENTS.md`, `prototype/docs/ALGORITHMS.md` (раздел 4), `prototype/docs/DATA_MODELS.md`.

## Файлы
* `prototype/src/core/annealing.ts`
* `prototype/src/core/index.ts`
* `prototype/test/core.test.ts`

## Что сделать
1. `initAnnealing`: выбирает стартовую раскладку из 12 попыток как обманчивую локальную ловушку строго выше цели (`E > targetEnergy + 6`), `maxSteps = 10`, `reheatsLeft = 3`, `manualSwapsLeft = 0`.
2. `evaluateTerraceEnergy` учитывает базовую отдачу, синергии/конфликты, штраф за неподходящую площадку, длину трассы ACO, качество грунта и экономию `B_rem - pipeSurcharge - F`.
3. Управление:
   - `toggleModuleLock` (заморозка `LOCK` по клику на модуль; ручных перестановок нет);
   - `adjustTemperature` (подогрев с лимитом `reheatsLeft` и свободное охлаждение до `T_MIN = 0.6`);
   - `annealStep(..., iterations = 5)` — 5 попыток за шаг с записью всех 5 событий в `recentLog` и охлаждением `COOL_GAMMA = 0.96`;
   - `solverAnneal` честно остужает схему до `T_MIN` без подмены на горячий снимок.

## Проверка
Детерминизм, защита `locked` модулей, валидация остывшей схемы (`temperature <= 8 && currentEnergy <= targetEnergy`) и снижение нагрузки в симуляции.
