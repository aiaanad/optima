import type { ControlPoint, Tier } from './types';
import { mulberry32 } from './rng';

const K = 16;
const GRID_SIZE = 1024;

function areAdjacent(a: number, b: number): boolean {
  return (a + K - b) % K === 1 || (b + K - a) % K === 1;
}

export interface SoilModel {
  control: ControlPoint[];
  L: number;
  x_true: number;
  f_min: number;
}

function psiForTier(tier: Tier): number {
  switch (tier) {
    case 1:
      return 0;
    case 2:
      return Math.PI / 4;
    case 3:
      return Math.PI / 2;
  }
}

export function soilValue(control: ControlPoint[], x: number): number {
  const first = control[0];
  const last = control[control.length - 1];
  if (first === undefined || last === undefined) {
    throw new RangeError('Soil control points must not be empty');
  }

  if (x <= first.x) {
    return first.y;
  }
  if (x >= last.x) {
    return last.y;
  }

  for (let i = 0; i < control.length - 1; i += 1) {
    const left = control[i];
    const right = control[i + 1];
    if (left === undefined || right === undefined || x > right.x) {
      continue;
    }

    const ratio = (x - left.x) / (right.x - left.x);
    return left.y + ratio * (right.y - left.y);
  }

  return last.y;
}

export function buildSoil(seed: number, tier: Tier, W: number): SoilModel {
  if (!Number.isFinite(W) || W <= 0) {
    throw new RangeError('W must be a positive finite number');
  }

  const psi = psiForTier(tier);
  const values = Array.from({ length: K + 1 }, (_, i) => {
    const angle = (2 * Math.PI * i) / K;
    return 50 + 30 * Math.sin(angle + psi) + 10 * Math.cos(3 * angle);
  });

  let globalIndex = 0;
  for (let i = 1; i < values.length; i += 1) {
    const value = values[i];
    const currentMin = values[globalIndex];
    if (value !== undefined && currentMin !== undefined && value < currentMin) {
      globalIndex = i;
    }
  }

  const globalPhysicalIndex = globalIndex % K;
  const localMinima: number[] = [];
  for (let i = 0; i < K; i += 1) {
    if (i === globalPhysicalIndex) {
      continue;
    }
    const previous = values[(i + K - 1) % K];
    const current = values[i];
    const next = values[(i + 1) % K];
    if (
      previous !== undefined &&
      current !== undefined &&
      next !== undefined &&
      current <= previous &&
      current <= next &&
      (current < previous || current < next)
    ) {
      localMinima.push(i);
    }
  }

  const random = mulberry32(seed);
  for (let i = localMinima.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const current = localMinima[i];
    const selected = localMinima[j];
    if (current !== undefined && selected !== undefined) {
      localMinima[i] = selected;
      localMinima[j] = current;
    }
  }
  const targetCount = 1 + Math.floor(random() * 2);
  const selectedLocalMinima: number[] = [];

  for (const index of localMinima) {
    if (
      selectedLocalMinima.length < targetCount &&
      !selectedLocalMinima.some((selected) => areAdjacent(index, selected))
    ) {
      selectedLocalMinima.push(index);
    }
  }

  const fallbackCandidates = Array.from({ length: K }, (_, index) => index)
    .filter(
      (index) =>
        index !== globalPhysicalIndex &&
        !areAdjacent(index, globalPhysicalIndex) &&
        !selectedLocalMinima.some(
          (selected) => index === selected || areAdjacent(index, selected),
        ),
    )
    .sort((a, b) => {
      const valueA = values[a] ?? Number.POSITIVE_INFINITY;
      const valueB = values[b] ?? Number.POSITIVE_INFINITY;
      return valueA - valueB || a - b;
    });

  for (const index of fallbackCandidates) {
    if (selectedLocalMinima.length >= targetCount) {
      break;
    }
    selectedLocalMinima.push(index);
  }
  const selected = new Set(selectedLocalMinima);

  values[globalPhysicalIndex] = 10;
  if (globalPhysicalIndex === 0) {
    values[K] = 10;
  }
  for (let i = 0; i < K; i += 1) {
    const value = values[i];
    if (i === globalPhysicalIndex || selected.has(i)) {
      if (selected.has(i)) {
        values[i] = 30;
        if (i === 0) {
          values[K] = 30;
        }
      }
    } else if (value !== undefined && value < 40) {
      values[i] = 40;
    }
  }
  const firstValue = values[0];
  if (firstValue !== undefined) {
    values[K] = firstValue;
  }

  const control = values.map((y, i) => ({ x: (i * W) / K, y }));
  let L = 0;
  for (let i = 0; i < K; i += 1) {
    const left = control[i];
    const right = control[i + 1];
    if (left !== undefined && right !== undefined) {
      L = Math.max(L, Math.abs((right.y - left.y) / (W / K)));
    }
  }
  if (L < 0.01) {
    L = 0.01;
  }

  let x_true = 0;
  let f_min = Number.POSITIVE_INFINITY;
  for (let i = 0; i <= GRID_SIZE; i += 1) {
    const x = (i * W) / GRID_SIZE;
    const value = soilValue(control, x);
    if (value < f_min) {
      f_min = value;
      x_true = x;
    }
  }

  return { control, L, x_true, f_min };
}
