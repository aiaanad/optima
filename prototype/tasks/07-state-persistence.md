# Задача 07 — Машина состояний, анти-спойлер и сохранения

## Читать перед работой
`prototype/AGENTS.md`, `prototype/docs/ARCHITECTURE.md`, `prototype/docs/DATA_MODELS.md`.

## Файлы
* `prototype/src/state/gameState.ts`
* `prototype/src/state/persistence.ts`
* `prototype/src/state/store.ts`
* `prototype/test/core.test.ts`

## Что сделать
1. `store.ts` со всеми переходами экранов и защищённым `getUiSnapshot(state)` (`truth = null` и скрытие `rock`/`subRock` на неразведанных клетках до `VALIDATION`).
2. `probeMapCell` и `pickTerracePad`: учёт `C_ROCK_HIT`, автозапуск `2` стартовых волн ACO при выборе площадки `P★` (без бесплатных волн при `narrowSelectedCells` и с приоритетом `!subRock` при переназначении суженной площадки).
3. Передача `pipeSurcharge` и `minG` площадки (через `summarizeRegion`) в контекст отжига, расчёт награды (`B_rem - pipeSurcharge - F`) и `annealing.currentEnergy` в итоговую оценку эффективности.
4. Лимиты без авто-решателей: `acoWavesLeft` (`4–5`), `maxSteps = 10`, `reheatsLeft = 3`, без ручных перестановок модулей; телеметрия ОПТИМЫ на простом русском языке с единым термином «вязкий ил (~)».
5. `localStorage` сохранения мета-прогресса и одноразовый возврат `validation_retry` (с запасом `maxSteps >= stepCount + 4` и `reheatsLeft >= 1` при возврате в отжиг).
