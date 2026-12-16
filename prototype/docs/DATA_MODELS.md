# DATA MODELS — типы данных и изоляция спойлеров

Все типы объявляются в `prototype/src/core/types.ts` и реэкспортируются через `prototype/src/core/index.ts`.

## Изоляция скрытых данных (Anti-Spoiler Contract)
`OrderPublicState` и очищенный `UiSnapshot` передаются в UI-экраны до Валидации (`truth: null`). `OrderGroundTruth` **никогда** не передаётся в экраны `Cartographer`, `Prune`, `Geologist`, `Annealing`.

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
  subRock: boolean; // скрытая микро-скала внутри крупной клетки (до сужения)
  probed: boolean;
  suitability: number | null; // minG в области (для 32x32 свёртки)
  maxSuitability: number | null; // maxG в области
  drag: number | null; // среднее сопротивление грунта для трубы
  hazardCount: number | null;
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
  beacons: string[];
  edges: AcoEdge[];
  bestPathIds: string[];
  bestPathPoints: Point2D[];
  bestCost: number;
  pipeSurcharge: number; // переплата за прокладку трубы через вязкий ил (0..28)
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

export interface AnnealContext {
  padSuitability: number;
  g0: number;
  acoPathCost: number;
  budgetSavings: number;
  bestSoilCost: number;
  preheatBonus: boolean;
}

export interface AnnealTransition {
  desc: string;
  deltaE: number;
  acceptProb: number;
  accepted: boolean;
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
  maxSteps: number;
  reheatsLeft: number;
  manualSwapsLeft: number;
  lastTransition: AnnealTransition | null;
  recentLog: AnnealTransition[]; // журнал последних 5 попыток отжига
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
  suitabilityGrid: number[][]; // 32x32 поле пригодности
  rockGrid: boolean[][];       // 32x32 поле скал (включая микро-пики)
  dragGrid: number[][];        // 8x8 вязкость грунта для трассы трубы
  costField: number[][];       // 17x17 скрытое поле стоимости опоры
  guaranteedPad: Point2D;
  corridorCellIds: string[];
  pathCurve: Point2D[];
  s_true: number;
  f_min: number;
  L_path: number;
}
```
