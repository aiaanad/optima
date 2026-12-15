# Задача 07 — Машина состояний, анти-спойлер и сохранения

## Читать перед работой
`prototype/AGENTS.md`, `prototype/docs/ARCHITECTURE.md`, `prototype/docs/DATA_MODELS.md`.

## Файлы
* `prototype/src/state/gameState.ts`
* `prototype/src/state/persistence.ts`
* `prototype/src/state/store.ts`
* `prototype/test/core.test.ts`

## Что сделать
1. Реализовать `store.ts` со всеми переходами экранов: `WORKSHOP`, `ORDER_CARD`, `CARTOGRAPHER`, `PRUNE`, `GEOLOGIST`, `ANNEALING`, `VALIDATION`, `RESULT`.
2. Реализовать `getUiSnapshot(state)` — обнуляет `truth` и скрывает `rock` у неразведанных клеток (`!cell.probed`) на всех этапах до `VALIDATION`.
3. В `probeMapCell` и `pickTerracePad`: при попадании в скрытую скалу снимать штраф ремонта бура `C_ROCK_HIT = 3` (при выборе неразведанной клетки под `P★` автоматически запускать зонд, чтобы нельзя было обойти скалу бесплатно).
4. Реализовать безопасное сохранение мета-прогресса мастерской (кредиты, XP, версия ОПТИМЫ, апгрейды, построенные террасы) в `localStorage` и сброс кампании.
5. Поддержать `validation_retry` (возврат на Геолога или Отжиг без штрафа 1 раз за заказ).

## Проверка
Тест проверяет, что `getUiSnapshot` не раскрывает `truth` и скрытые скалы на этапах 1–3, `probeMapCell` списывает `C_ROCK_HIT` при ударе о скалу и переходы экранов строго следуют графу состояний.
