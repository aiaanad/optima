# DATA MODELS

Все типы создаются в `src/core/types.ts` (task 01) и реэкспортируются из
`src/core/index.ts`. Ниже — эталонные интерфейсы; имена полей менять нельзя.

```ts
export type Tier = 1 | 2 | 3;

export interface ControlPoint { x: number; y: number; }
export interface Interval { x0: number; x1: number; }
export interface Cell { x0: number; x1: number; }
export interface KnownPoint { x: number; y: number; }

export interface IntervalState {
  a: number; b: number;
  fa: number; fb: number;
}

export interface Order {
  id: string;
  tier: Tier;
  W: number;
  B: number;
  F: number;
  R_fixed: number;
  tol: number;
  zone: { left: number; right: number };
  g0: number;
  phi: number;
  psi: number;
  f_control_points: ControlPoint[];
  L: number;
  x_true: number;
  f_min: number;
}

export interface UpgradeFlags {
  cartographer_free_step: boolean;
  validation_retry: boolean;
}

export interface ValidationResult {
  budget:      { pass: boolean; reason?: string };
  accuracy:    { pass: boolean; reason?: string };
  environment: { pass: boolean; reason?: string };
  allPass: boolean;
}

export type Screen =
  | "WORKSHOP"
  | "ORDER_CARD"
  | "CARTOGRAPHER"
  | "PRUNE"
  | "GEOLOGIST"
  | "VALIDATION"
  | "RESULT";

export interface GameState {
  screen: Screen;
  credits: number;
  xp: number;
  level: 1 | 2 | 3;
  upgrades: UpgradeFlags;
  tier: Tier;
  orderIndex: number;
  order: Order | null;

  activeCells: Cell[];
  nSteps: number;
  B_rem: number;
  D_j: Interval[];

  keptD_j: Interval[];
  intervals: IntervalState[];
  known: KnownPoint[];
  f_best: number;
  x_best: number;
  boreholes: number;
  converged: boolean;

  validation: ValidationResult | null;
  lastReward: number;
}
```

## Правила

- Поля `order.f_control_points` — «сырые» контрольные точки; f(x) считается
  через `soilValue(control, x)` (кусочно-линейная интерполяция).
- `D_j` и `keptD_j` — наборы интервалов, возможно несвязные.
- `intervals` (у Геолога) хранят концы и значения на концах.
- `f_best` инициализируется в `Infinity` до первого засева; после — min по known.
