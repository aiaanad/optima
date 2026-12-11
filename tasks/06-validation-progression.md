# 06. validation & progression

## Цель

Три проверки валидации и функции прогрессии/улучшений.

## Читать

- `AGENTS.md`
- `docs/ALGORITHMS.md` (секция Валидация)
- `docs/ECONOMY.md` (секции Прогрессия, Улучшения)

## Файлы задачи

- `src/core/validation.ts`
- `src/core/progression.ts`
- `src/core/index.ts` (дописать export)
- `test/validation.test.ts`
- `test/progression.test.ts`

## Сигнатуры

```ts
// validation.ts
export function validate(inp: ValidationInput): ValidationResult;

// progression.ts
export function levelForXP(xp: number): 1 | 2 | 3;
export function slotsForLevel(level: 1 | 2 | 3): number;
export const UPGRADE_COST: Record<keyof UpgradeFlags, number>;
export const UPGRADE_REQ_LEVEL: Record<keyof UpgradeFlags, 1 | 2 | 3>;
export function canBuyUpgrade(
  key: keyof UpgradeFlags,
  level: number,
  credits: number,
  owned: UpgradeFlags,
): boolean;
```

## Требования

- `validate`: три проверки (budget, accuracy, environment) по формулам из
  `docs/ALGORITHMS.md`. Тексты причин — дословные.
- `levelForXP`: <200 → 1, 200–499 → 2, ≥500 → 3.
- `slotsForLevel(l) === l`.
- `UPGRADE_COST = { cartographer_free_step: 100, validation_retry: 150 }`.
- `UPGRADE_REQ_LEVEL = { cartographer_free_step: 2, validation_retry: 3 }`.
- `canBuyUpgrade`: false, если owned, уровень мал, кредитов мало.

## Критерии приёмки

- [ ] validate с B_rem = F возвращает budget.pass = true.
- [ ] validate с B_rem = F−1 → budget.pass = false, reason «Не хватило на монтаж».
- [ ] validate при x_best = x_true, f_best = f_min, маленьком slope,
      in_zone, g_ok → allPass = true.
- [ ] levelForXP(0) === 1, levelForXP(200) === 2, levelForXP(500) === 3.
- [ ] canBuyUpgrade("cartographer_free_step", 2, 100, {false,false}) === true.
- [ ] canBuyUpgrade(..., 1, 100, ...) === false (уровень мал).

## Что НЕ делать

- Не менять тексты причин.
- Не добавлять четвёртую проверку.
