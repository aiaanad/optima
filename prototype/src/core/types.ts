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
  subRock: boolean;
  probed: boolean;
  suitability: number | null;
  maxSuitability: number | null;
  drag: number | null;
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
  pipeSurcharge: number;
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
  row: number;
  col: number;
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
  recentLog: AnnealTransition[];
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
  suitabilityGrid: number[][];
  rockGrid: boolean[][];
  dragGrid: number[][];
  costField: number[][];
  guaranteedPad: Point2D;
  corridorCellIds: string[];
  pathCurve: Point2D[];
  s_true: number;
  f_min: number;
  L_path: number;
}

export type UpgradeKey =
  | 'sonar_probes'
  | 'cartographer_free_step'
  | 'pheromone_memory'
  | 'lipschitz_gauge'
  | 'thermal_preheat'
  | 'validation_retry';

export type UpgradeFlags = Record<UpgradeKey, boolean>;

export interface UpgradeDef {
  key: UpgradeKey;
  title: string;
  price: number;
  minLevel: 1 | 2 | 3 | 4;
  description: string;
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
  budget: { pass: boolean; reason?: string };
  accuracy: { pass: boolean; reason?: string };
  environment: { pass: boolean; reason?: string };
  layout: { pass: boolean; reason?: string };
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
  engineeringMode: boolean;
  credits: number;
  xp: number;
  level: 1 | 2 | 3 | 4;
  optimaVersion: OptimaVersion;
  upgrades: UpgradeFlags;
  availableOrders: OrderPublicState[];
  completedTerraces: CompletedTerrace[];
  orderIndex: number;

  activeOrder: OrderPublicState | null;
  truth: OrderGroundTruth | null;

  cells: GridCell[];
  selectedCellIds: string[];
  padCellId: string | null;
  nSteps: number;
  B_rem: number;
  freeProbesLeft: number;
  acoWavesLeft: number;
  aco: AcoState | null;
  D_j: Interval[];

  keptD_j: Interval[];
  intervals: IntervalState[];
  known: KnownPoint[];
  f_best: number;
  s_best: number;
  boreholes: number;
  converged: boolean;

  annealing: AnnealingState | null;

  retryUsed: boolean;
  validation: ValidationResult | null;
  lastReward: number;
  lastXpGain: number;
  lastMessage: string;
}

export type UiSnapshot = Omit<GameState, 'truth'> & {
  truth: OrderGroundTruth | null;
};
