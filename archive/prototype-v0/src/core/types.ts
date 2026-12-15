export type Tier = 1 | 2 | 3;

export interface ControlPoint {
  x: number;
  y: number;
}

export interface Interval {
  x0: number;
  x1: number;
}

export interface Cell {
  x0: number;
  x1: number;
}

export interface KnownPoint {
  x: number;
  y: number;
}

export interface IntervalState {
  a: number;
  b: number;
  fa: number;
  fb: number;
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
  budget: { pass: boolean; reason?: string };
  accuracy: { pass: boolean; reason?: string };
  environment: { pass: boolean; reason?: string };
  allPass: boolean;
}

export interface ValidationInput {
  B_rem: number;
  F: number;
  x_best: number;
  f_best: number;
  W: number;
  tol: number;
  x_true: number;
  f_min: number;
  L: number;
  control: ControlPoint[];
  zone: { left: number; right: number };
  g0: number;
  phi: number;
}

export type Screen =
  | 'WORKSHOP'
  | 'ORDER_CARD'
  | 'CARTOGRAPHER'
  | 'PRUNE'
  | 'GEOLOGIST'
  | 'VALIDATION'
  | 'RESULT';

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
