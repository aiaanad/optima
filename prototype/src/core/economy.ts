import type {
  OptimaVersion,
  OrderPublicState,
  Tier,
  UpgradeDef,
  UpgradeFlags,
  UpgradeKey,
} from './types';

export const START_CREDITS = 120;
export const C_PROBE = 2;
export const C_ROCK_HIT = 3;
export const C_MAP = 8;
export const SAVINGS_RATIO = 0.5;
export const FAIL_RATIO = 0.2;
export const SOFTLOCK_THRESHOLD = 30;
export const SOFTLOCK_GRANT = 40;

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    key: 'sonar_probes',
    title: 'Эхо-щупы Картографа',
    price: 90,
    minLevel: 1,
    description: '+3 бесплатных зонда в каждом заказе и подсветка 4 соседей',
  },
  {
    key: 'cartographer_free_step',
    title: 'Калибровка сетки',
    price: 120,
    minLevel: 2,
    description: 'Первый шаг уточнения карты 2×2 бесплатен',
  },
  {
    key: 'pheromone_memory',
    title: 'Память следа муравьёв',
    price: 130,
    minLevel: 2,
    description: '+1 маяк маршрута (итого 3) и +5 волн поиска обхода',
  },
  {
    key: 'lipschitz_gauge',
    title: 'Тензодатчик склона',
    price: 140,
    minLevel: 2,
    description: 'Скидка 15% на базовую цену скважины при поиске опоры',
  },
  {
    key: 'thermal_preheat',
    title: 'Предукладка террасы',
    price: 160,
    minLevel: 3,
    description: 'Мягкий старт сборки и 2-й закреплённый блок (LOCK)',
  },
  {
    key: 'validation_retry',
    title: 'Аварийная перепроверка',
    price: 180,
    minLevel: 3,
    description: '1 раз за заказ можно вернуться с проверки к опоре или сборке',
  },
];

export function defaultUpgrades(): UpgradeFlags {
  return {
    sonar_probes: false,
    cartographer_free_step: false,
    pheromone_memory: false,
    lipschitz_gauge: false,
    thermal_preheat: false,
    validation_retry: false,
  };
}

export function probeCost(
  freeProbesLeft: number,
  level: 1 | 2 | 3 | 4,
): number {
  if (freeProbesLeft > 0) return 0;
  return level === 4 ? Number((C_PROBE * 0.9).toFixed(2)) : C_PROBE;
}

export function mapStepCost(
  nSteps: number,
  upgrades: UpgradeFlags,
  level: 1 | 2 | 3 | 4,
): number {
  if (upgrades.cartographer_free_step && nSteps === 0) return 0;
  return level === 4 ? Number((C_MAP * 0.9).toFixed(2)) : C_MAP;
}

export function computeReward(
  order: Pick<OrderPublicState, 'R_fixed' | 'F'>,
  B_rem: number,
  allPass: boolean,
  level: 1 | 2 | 3 | 4,
  pipeSurcharge = 0,
): number {
  if (!allPass) {
    return -Math.round(FAIL_RATIO * order.R_fixed);
  }
  const savings = Math.max(0, B_rem - pipeSurcharge - order.F);
  const raw = order.R_fixed + Math.round(SAVINGS_RATIO * savings);
  return level === 4 ? Math.round(raw * 1.15) : raw;
}

export function applyCreditsDelta(credits: number, delta: number, allPass: boolean): number {
  const next = credits + delta;
  if (!allPass && next < SOFTLOCK_THRESHOLD) {
    return SOFTLOCK_GRANT;
  }
  return Math.max(0, next);
}

export function canBuyUpgrade(
  key: UpgradeKey,
  credits: number,
  level: 1 | 2 | 3 | 4,
  upgrades: UpgradeFlags,
): { ok: boolean; reason?: string } {
  if (upgrades[key]) return { ok: false, reason: 'Уже установлено' };
  const def = UPGRADE_DEFS.find((u) => u.key === key);
  if (!def) return { ok: false, reason: 'Неизвестный модуль' };
  if (level < def.minLevel) {
    return { ok: false, reason: `Требуется уровень ОПТИМЫ ${def.minLevel}` };
  }
  if (credits < def.price) {
    return { ok: false, reason: 'Недостаточно кредитов' };
  }
  return { ok: true };
}

export function buyUpgrade(
  key: UpgradeKey,
  credits: number,
  level: 1 | 2 | 3 | 4,
  upgrades: UpgradeFlags,
): { credits: number; upgrades: UpgradeFlags; bought: boolean; reason?: string } {
  const check = canBuyUpgrade(key, credits, level, upgrades);
  if (!check.ok) {
    return { credits, upgrades, bought: false, reason: check.reason };
  }
  const def = UPGRADE_DEFS.find((u) => u.key === key)!;
  return {
    credits: credits - def.price,
    upgrades: { ...upgrades, [key]: true },
    bought: true,
  };
}

export function availableTiersForLevel(level: 1 | 2 | 3 | 4): Tier[] {
  if (level >= 3) return [1, 2, 3];
  if (level === 2) return [1, 2];
  return [1];
}

export function versionLabel(v: OptimaVersion): string {
  switch (v) {
    case 'v0.1':
      return 'v0.1 · Слепой режим';
    case 'v1.0':
      return 'v1.0 · Калибровка карты';
    case 'v2.0':
      return 'v2.0 · Рой и прогноз';
    case 'v3.0':
      return 'v3.0 · Автономная сеть';
  }
}
