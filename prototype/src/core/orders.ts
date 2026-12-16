import { availableTiersForLevel } from './economy';
import { orderSlotsForLevel } from './progression';
import { createRng } from './rng';
import { MAP_SIZE, generateTerrain } from './terrain';
import type {
  ModuleType,
  OrderGroundTruth,
  OrderPublicState,
  SettlementId,
  Tier,
  UpgradeFlags,
} from './types';

interface TierConfig {
  settlement: SettlementId;
  titlePrefix: string;
  brief: string;
  B: number;
  F: number;
  R_fixed: number;
  tol: number;
  zone: { left: number; right: number };
  g0: number;
  keepLimit: number;
  freeProbes: number;
  targetEnergy: number;
  modules: ModuleType[];
}

export const TIER_CONFIGS: Record<Tier, TierConfig> = {
  1: {
    settlement: 'salt_oasis',
    titlePrefix: 'Оазис Солончаков',
    brief: 'Стабильная терраса с орошением. Нужна надёжная опора и связка теплицы с опреснителем.',
    B: 152,
    F: 30,
    R_fixed: 150,
    tol: 0.016,
    zone: { left: 25, right: 95 },
    g0: 58,
    keepLimit: 6,
    freeProbes: 4,
    targetEnergy: -48,
    modules: ['GREENHOUSE', 'DESALINATOR', 'SOLAR', 'WINDBREAK', 'STORAGE'],
  },
  2: {
    settlement: 'wind_canyon',
    titlePrefix: 'Каньон Ветров',
    brief: 'Узкая трасса среди скал и порывов ветра. Берегите бюджет на точное бурение.',
    B: 145,
    F: 35,
    R_fixed: 210,
    tol: 0.05,
    zone: { left: 20, right: 95 },
    g0: 64,
    keepLimit: 4,
    freeProbes: 3,
    targetEnergy: -60,
    modules: ['GREENHOUSE', 'GREENHOUSE', 'DESALINATOR', 'SOLAR', 'WINDBREAK', 'STORAGE'],
  },
  3: {
    settlement: 'basalt_rift',
    titlePrefix: 'Базальтовый Разлом',
    brief: 'Хрупкая оранжерея высокого давления. Минимальный допуск и сложный рельеф.',
    B: 160,
    F: 40,
    R_fixed: 280,
    tol: 0.035,
    zone: { left: 15, right: 95 },
    g0: 70,
    keepLimit: 5,
    freeProbes: 2,
    targetEnergy: -74,
    modules: [
      'GREENHOUSE',
      'GREENHOUSE',
      'DESALINATOR',
      'DESALINATOR',
      'SOLAR',
      'WINDBREAK',
      'STORAGE',
    ],
  },
};

const SITE_CODES = ['АЛЬФА', 'ВЕГА', 'ДЕЛЬТА', 'СИГМА', 'ТАУ', 'КАППА'];

export function generateOrderPair(
  seed: number,
  tier: Tier,
  upgrades: UpgradeFlags,
): { publicOrder: OrderPublicState; truth: OrderGroundTruth } {
  const cfg = TIER_CONFIGS[tier];
  const { truth, sourceCellId, baseL } = generateTerrain(seed, tier, cfg.zone, cfg.g0);
  const code = SITE_CODES[Math.abs(seed) % SITE_CODES.length] ?? 'АЛЬФА';
  const freeProbesLeft = cfg.freeProbes + (upgrades.sonar_probes ? 3 : 0);

  return {
    publicOrder: {
      id: `ord_${tier}_${seed}`,
      seed,
      tier,
      settlement: cfg.settlement,
      title: `${cfg.titlePrefix} // ${code}-${seed}`,
      brief: cfg.brief,
      W: MAP_SIZE,
      B: cfg.B,
      F: cfg.F,
      R_fixed: cfg.R_fixed,
      tol: cfg.tol,
      zone: { ...cfg.zone },
      g0: cfg.g0,
      keepLimit: cfg.keepLimit,
      freeProbesLeft,
      sourceCellId,
      L: baseL,
      targetEnergy: cfg.targetEnergy,
      requiredModules: [...cfg.modules],
    },
    truth,
  };
}

export function generateAvailableOrders(
  orderIndex: number,
  level: 1 | 2 | 3 | 4,
  upgrades: UpgradeFlags,
): OrderPublicState[] {
  const slots = orderSlotsForLevel(level);
  const tiers = availableTiersForLevel(level);
  const rng = createRng(101 + orderIndex * 17);
  const orders: OrderPublicState[] = [];

  for (let i = 0; i < slots; i += 1) {
    const tier = tiers[Math.min(tiers.length - 1, i)] ?? 1;
    const seed = 42 + orderIndex * 13 + i * 7 + Math.floor(rng() * 5);
    orders.push(generateOrderPair(seed, tier, upgrades).publicOrder);
  }
  return orders;
}
