# 05. economy & orders

## Цель

Константы экономики, генерация заказов, computeReward.

## Читать

- `AGENTS.md`
- `docs/ECONOMY.md`

## Файлы задачи

- `src/core/economy.ts`
- `src/core/orders.ts`
- `src/core/index.ts` (дописать export)
- `test/economy.test.ts`

## Сигнатуры

```ts
// economy.ts
export const ECON = {
  START_CREDITS: 100,
  C_MAP: 5,
  P0: 10,
  ALPHA: 0.1,
  BETA: 0.2,
  EPS: 0.5,
  FAIL_RATIO: 0.2,
  SAVINGS_RATIO: 0.5,
} as const;
export function computeReward(
  fixed: number, bRem: number, F: number, fail: boolean,
): number;

// orders.ts
export interface OrderParams {
  B: number; F: number; R_fixed: number; tol: number;
  zone: { left: number; right: number };
  g0: number; phi: number; psi: number;
}
export const TIER_PARAMS: Record<Tier, OrderParams>;
export function generateOrder(tier: Tier, seed: number, W?: number): Order;
```

## Требования

- `ECON` — все константы из docs/ECONOMY.md.
- `computeReward`: `fail ? −0.2·fixed : fixed + 0.5·max(0, bRem − F)`.
- `TIER_PARAMS` — точные значения из docs/ECONOMY.md.
- `generateOrder`: `id = "t{tier}-{seed}"`; `f_control_points`, `L`, `x_true`,
  `f_min` — из `buildSoil(seed, tier, W)`. `W` по умолчанию 100.

## Критерии приёмки

- [ ] `generateOrder(1, 42).B === 100`, `.F === 30`, `.R_fixed === 150`.
- [ ] `generateOrder(1, 42).f_control_points.length === 17`.
- [ ] `generateOrder(1, 42)` детерминирован (два вызова дают одно и то же).
- [ ] `computeReward(150, 40, 30, false) === 155`.
- [ ] `computeReward(150, 0, 30, true) === −30`.

## Что НЕ делать

- Не менять константы.
- Не переопределять формат id.
