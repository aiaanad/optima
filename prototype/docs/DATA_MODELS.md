# DATA MODELS — типы данных и изоляция спойлеров

Все типы объявляются в `prototype/src/core/types.ts` и реэкспортируются через `prototype/src/core/index.ts`.

## Изоляция скрытых данных (Anti-Spoiler Contract)
`OrderPublicState` передаётся в UI-экраны до Валидации. `OrderGroundTruth` **никогда** не передаётся в компоненты `Cartographer`, `Prune`, `Geologist`, `Annealing` — оно используется только модулями `core/terrain.ts` и `core/aco.ts` при ответе на конкретный запрос скважины `f(s)` и на экране `VALIDATION`/`RESULT`.

```ts
export type Tier = 1 | 2 | 3;
export type OptimaVersion = 'v0.1' | 'v1.0' | 'v2.0' | 'v3.0';
export type SettlementId = 'salt_oasis' | 'wind_canyon' | 'basalt_rift';

export interface Point2D {
  x: number;
  y: number;
}

export interface GridCell {
  id: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  level: 0 | 1 | 2;
  rock: boolean;
  probed: boolean;
  suitability: number | null; // G(center), null пока не прозондировано (кроме стартовых)
  hazardCount: number | null; // число опасных соседей 3x3 (подсказка «Сапёра»)
}

export interface Interval {
  x0: number;
  x1: number;
}

export interface KnownPoint {
  s: number;
  f: number;
}

export interface IntervalState {
  a: number;
  b: number;
  fa: number;
  fb: number;
  R: number;
  xStar: number;
}

export interface AcoEdge {
  from: string;
  to: string;
  pheromone: number;
  cost: number;
}

export interface AcoState {
  mode: 'explore' | 'exploit';
  beacons: string[]; // id клеток с маяками
  edges: AcoEdge[];
  bestPathIds: string[];
  bestPathPoints: Point2D[];
  bestCost: number;
  iterations: number;
}

export type ModuleType =
  | 'GREENHOUSE'
  | 'DESALINATOR'
  | 'SOLAR'
  | 'WINDBREAK'
  | 'STORAGE';

export interface PlacedModule {
  id: string;
  type: ModuleType;
  row: number; // 0..4
  col: number; // 0..4
  locked: boolean;
}

export interface AnnealingState {
  gridSize: 5;
  inlet: { row: number; col: number };
  modules: PlacedModule[];
  bestModules: PlacedModule[];
  temperature: number;
  initialTemp: number;
  currentEnergy: number;
  bestEnergy: number;
  targetEnergy: number;
  stepCount: number;
}

export interface OrderPublicState {
  id: string;
  seed: number;
  tier: Tier;
  settlement: SettlementId;
  title: string;
  brief: string;
  W: number;
  B: number;
  F: number;
  R_fixed: number;
  tol: number;
  zone: { left: number; right: number };
  g0: number;
  keepLimit: number;
  freeProbesLeft: number;
  sourceCellId: string;
  L: number;
  targetEnergy: number;
  requiredModules: ModuleType[];
}

export interface OrderGroundTruth {
  suitabilityGrid: number[][]; // скрытое точное G до зондирования
  rockGrid: boolean[][];
  costField: number[][];       // скрытое F(x, y) для бурения и Валидации
  guaranteedPad: Point2D;
  corridorCellIds: string[];
  // Заполняется при развёртке 2D->1D трассы ACO:
  pathCurve: Point2D[];
  s_true: number;
  f_min: number;
  L_path: number;
}

export interface UpgradeFlags {
  sonar_probes: boolean;
  cartographer_free_step: boolean;
  pheromone_memory: boolean;
  lipschitz_gauge: boolean;
  thermal_preheat: boolean;
  validation_retry: boolean;
}

export interface CompletedTerrace {
  orderId: string;
  title: string;
  settlement: SettlementId;
  tier: Tier;
  reward: number;
  energy: number;
}

export interface ValidationResult {
  budget:      { pass: boolean; reason?: string };
  accuracy:    { pass: boolean; reason?: string };
  environment: { pass: boolean; reason?: string };
  layout:      { pass: boolean; reason?: string };
  allPass: boolean;
}

export type Screen =
  | 'WORKSHOP'
  | 'ORDER_CARD'
  | 'CARTOGRAPHER'
  | 'PRUNE'
  | 'GEOLOGIST'
  | 'ANNEALING'
  | 'VALIDATION'
  | 'RESULT';

export interface GameState {
  screen: Screen;
  engineeringMode: boolean; // тумблер формул и сравнения с эталоном
  credits: number;
  xp: number;
  level: 1 | 2 | 3 | 4;
  optimaVersion: OptimaVersion;
  upgrades: UpgradeFlags;
  availableOrders: OrderPublicState[];
  completedTerraces: CompletedTerrace[];
  orderIndex: number;

  activeOrder: OrderPublicState | null;
  truth: OrderGroundTruth | null; // НЕ передаётся в экраны этапов 1..3

  // Этап 1: Картограф + ACO
  cells: GridCell[];
  selectedCellIds: string[];
  padCellId: string | null;
  nSteps: number;
  B_rem: number;
  freeProbesLeft: number;
  aco: AcoState | null;
  D_j: Interval[];

  // Фильтр и Этап 2: Геолог
  keptD_j: Interval[];
  intervals: IntervalState[];
  known: KnownPoint[];
  f_best: number;
  s_best: number;
  boreholes: number;
  converged: boolean;

  // Этап 3: Имитация отжига
  annealing: AnnealingState | null;

  // Итог
  retryUsed: boolean;
  validation: ValidationResult | null;
  lastReward: number;
  lastXpGain: number;
  lastMessage: string;
}
```
