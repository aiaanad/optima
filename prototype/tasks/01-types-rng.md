# Задача 01 — Типы данных и детерминированный RNG

## Читать перед работой
`prototype/AGENTS.md`, `prototype/docs/DATA_MODELS.md`.

## Файлы
* `prototype/src/core/types.ts`
* `prototype/src/core/rng.ts`
* `prototype/src/core/index.ts`
* `prototype/test/core.test.ts`

## Что сделать
1. Описать все интерфейсы из `DATA_MODELS.md` с чётким разделением `OrderPublicState` и `OrderGroundTruth`.
2. Реализовать `createRng(seed: number): () => number` (mulberry32), возвращающую числа в `[0, 1)`.
3. Написать unit-тесты на воспроизводимость RNG при одинаковом `seed` и различие при разных `seed`.

## Проверка
`npm run lint && npm test`.
