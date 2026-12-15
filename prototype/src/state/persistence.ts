import type { CompletedTerrace, OptimaVersion, UpgradeFlags } from '../core';

const STORAGE_KEY = 'optima_tetis7_proto_v2';

export interface PersistedMeta {
  credits: number;
  xp: number;
  level: 1 | 2 | 3 | 4;
  optimaVersion: OptimaVersion;
  upgrades: UpgradeFlags;
  completedTerraces: CompletedTerrace[];
  orderIndex: number;
}

export function loadPersistedMeta(): PersistedMeta | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedMeta>;
    if (typeof parsed.credits !== 'number' || typeof parsed.xp !== 'number') {
      return null;
    }
    return {
      credits: parsed.credits,
      xp: parsed.xp,
      level: parsed.level ?? 1,
      optimaVersion: parsed.optimaVersion ?? 'v0.1',
      upgrades: parsed.upgrades as UpgradeFlags,
      completedTerraces: Array.isArray(parsed.completedTerraces) ? parsed.completedTerraces : [],
      orderIndex: typeof parsed.orderIndex === 'number' ? parsed.orderIndex : 0,
    };
  } catch {
    return null;
  }
}

export function savePersistedMeta(meta: PersistedMeta): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

export function clearPersistedMeta(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
