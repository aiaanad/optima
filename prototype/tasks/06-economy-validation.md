# Задача 06 — Экономика, заказы, валидация и переобучение ОПТИМЫ

## Читать перед работой
`prototype/AGENTS.md`, `prototype/docs/ECONOMY.md`, `prototype/docs/ALGORITHMS.md` (раздел 5).

## Файлы
* `prototype/src/core/economy.ts`
* `prototype/src/core/orders.ts`
* `prototype/src/core/validation.ts`
* `prototype/src/core/progression.ts`
* `prototype/src/core/index.ts`
* `prototype/test/core.test.ts`

## Что сделать
1. В `orders.ts`: генератор заказов для 3 поселений Предтеч (`salt_oasis`, `wind_canyon`, `basalt_rift`) и 3 тиров, возвращающий пару `{ publicOrder, truth }`.
2. В `economy.ts`: формулы наград (учитывая `B_rem - pipeSurcharge - F`), штрафа, защиты от софтлока (`credits >= 40`), покупка 6 улучшений мастерской с проверкой минимального уровня.
3. В `progression.ts`: расчёт `level` (`1..4`), `optimaVersion` (`v0.1..v3.0`), числа слотов заказов (`1..3`) и бонуса эффективности.
4. В `validation.ts`: 4 проверки (`budget` с вычетом `pipeSurcharge`, `accuracy`, `environment` с проверкой `32×32` чистоты `!allRock && !anyRock && minG >= g0`, `layout` с проверкой остужения `T <= 8` и текущей нагрузки `currentEnergy <= targetEnergy`) с понятными причинами отказа.

## Проверка
Тесты: анти-софтлок, невозможность купить апгрейд без уровня/кредитов, корректность 4 критериев валидации, рост версии ОПТИМЫ с XP.
