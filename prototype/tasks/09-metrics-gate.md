# Задача 09 — Симуляция 200 сидов и гейт метрик

## Читать перед работой
`prototype/AGENTS.md`, `prototype/docs/METRICS.md`.

## Файлы
* `prototype/test/metrics.test.ts`

## Что сделать
1. Прогнать 200 сидов (`seed = 1..200`) через связку всех 4 этапов для эталонного солвера (`solver`) и случайной стратегии (`random`).
2. Проверить **все** пороги из `docs/METRICS.md` без ослабления констант в тесте:
   - `successSolver > 0.75`, `successRandom < 0.20`;
   - `acoValidPathRate > 0.95`;
   - `piyavskyConvergedRate > 0.80`;
   - `annealImprovement > 0.25`;
   - среднее число скважин `4..10`, остаток `B_rem - pipeSurcharge - F` в `3..35`.
3. Проверить деградацию при отключении Картографа и при замене Пиявского на случайное бурение.

## Проверка
`npm test` полностью зелёный.
