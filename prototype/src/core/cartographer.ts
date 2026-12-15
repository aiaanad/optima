import { cellCenter, parseBaseCoords, probeCell, rootCellId, sampleSuitability } from './terrain';
import type { GridCell, OrderGroundTruth } from './types';

export function isCellInZone(cell: GridCell, zone: { left: number; right: number }): boolean {
  const c = cellCenter(cell);
  return c.x >= zone.left && c.x <= zone.right;
}

/**
 * Adaptive 2D grid narrowing keeping up to `keepLimit` disconnected subregions.
 * Selected cells are subdivided 2x2 independently (never collapsed to a single bounding box).
 */
export function playerNarrow(
  cells: GridCell[],
  selectedIds: string[],
  keepLimit: number,
  truth: Pick<OrderGroundTruth, 'suitabilityGrid' | 'rockGrid'>,
  g0: number,
): GridCell[] {
  const validSet = new Set(
    selectedIds.filter((id) => cells.some((c) => c.id === id && !c.rock)),
  );
  const hasSubdivided = cells.some((c) => c.level >= 1);
  const effectiveLimit = hasSubdivided ? Math.max(1, keepLimit * 2) : Math.max(1, keepLimit);
  const chosenIds = Array.from(validSet).slice(0, effectiveLimit);
  if (chosenIds.length === 0) {
    return cells;
  }

  const chosenLookup = new Set(chosenIds);
  const nextCells: GridCell[] = [];

  for (const cell of cells) {
    if (!chosenLookup.has(cell.id)) continue;
    const parentCoords = parseBaseCoords(cell.id);
    const isActuallyRock =
      cell.rock || (truth.rockGrid[parentCoords.row]?.[parentCoords.col] ?? false);
    if (isActuallyRock) {
      // Hidden rock discovered during narrowing cannot be subdivided into passable subcells
      nextCells.push({
        ...cell,
        rock: true,
        probed: true,
        suitability: 0,
      });
      continue;
    }
    if (cell.level >= 2) {
      nextCells.push(cell);
      continue;
    }

    const mx = (cell.x0 + cell.x1) / 2;
    const my = (cell.y0 + cell.y1) / 2;
    const nextLevel = (cell.level + 1) as 1 | 2;
    const quadrants: Array<[number, number, number, number]> = [
      [cell.x0, mx, cell.y0, my],
      [mx, cell.x1, cell.y0, my],
      [cell.x0, mx, my, cell.y1],
      [mx, cell.x1, my, cell.y1],
    ];

    quadrants.forEach(([x0, x1, y0, y1], idx) => {
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const suit = cell.probed ? sampleSuitability(truth.suitabilityGrid, cx, cy) : null;
      nextCells.push({
        id: `${cell.id}_${idx}`,
        x0,
        x1,
        y0,
        y1,
        level: nextLevel,
        rock: false,
        probed: cell.probed,
        suitability: suit,
        hazardCount: cell.probed ? cell.hazardCount : null,
      });
      void g0;
    });
  }

  return nextCells;
}

export function selectSolverKeepIds(
  cells: GridCell[],
  zone: { left: number; right: number },
  g0: number,
  keepLimit: number,
  sourceCellId: string,
): string[] {
  const hasSubdivided = cells.some((c) => c.level >= 1);
  const effectiveLimit = hasSubdivided ? Math.max(1, keepLimit * 2) : Math.max(1, keepLimit);
  const isKnownRock = (c: GridCell) => c.probed && c.rock;
  const candidates = cells.filter((c) => !isKnownRock(c) && isCellInZone(c, zone));
  const pool = candidates.length > 0 ? candidates : cells.filter((c) => !isKnownRock(c));
  const probedCells = cells.filter((c) => c.probed && !c.rock);

  const scored = pool.map((cell) => {
    const cCenter = cellCenter(cell);
    const suit = cell.suitability ?? 45;
    const aboveThreshold = cell.probed && suit >= g0 ? 120 : 0;
    const probedBonus = cell.probed ? suit : 0;
    const sourcePenalty = rootCellId(cell.id) === rootCellId(sourceCellId) ? -50 : 0;

    // Minesweeper inference for unprobed cells adjacent to probed neighbors (gradient + hazardCount)
    let neighborSignal = 0;
    for (const pc of probedCells) {
      const pCenter = cellCenter(pc);
      const dist = Math.hypot(cCenter.x - pCenter.x, cCenter.y - pCenter.y);
      if (dist <= 18) {
        const pSuit = pc.suitability ?? 40;
        if (pSuit >= g0) neighborSignal += 35 + (pSuit - g0) - (pc.hazardCount ?? 0) * 3;
        else if ((pc.hazardCount ?? 8) <= 3) neighborSignal += (4 - (pc.hazardCount ?? 4)) * 10;
      }
    }

    return {
      cell,
      id: cell.id,
      score: aboveThreshold + probedBonus + neighborSignal + sourcePenalty,
    };
  });

  // Identify likely pad (highest-scoring cell in zone) and bias keep selection along source -> pad approach
  scored.sort((a, b) => b.score - a.score);
  const bestPad = scored[0]?.cell;
  if (bestPad) {
    const padCenter = cellCenter(bestPad);
    for (const item of scored) {
      const cc = cellCenter(item.cell);
      if (cc.x > padCenter.x + 2) {
        item.score -= 30;
      } else if (Math.abs(cc.y - padCenter.y) <= 15 && cc.x >= padCenter.x - 28) {
        item.score += 22;
      }
    }
    scored.sort((a, b) => b.score - a.score);
  }

  return scored.slice(0, effectiveLimit).map((s) => s.id);
}

export function solverNarrow(
  cells: GridCell[],
  zone: { left: number; right: number },
  g0: number,
  keepLimit: number,
  sourceCellId: string,
  truth: Pick<OrderGroundTruth, 'suitabilityGrid' | 'rockGrid'>,
): GridCell[] {
  const keepIds = selectSolverKeepIds(cells, zone, g0, keepLimit, sourceCellId);
  return playerNarrow(cells, keepIds, keepLimit, truth, g0);
}

export function solverProbeStep(
  cells: GridCell[],
  truth: Pick<OrderGroundTruth, 'suitabilityGrid' | 'rockGrid'>,
  zone: { left: number; right: number },
  g0: number,
  withSonar: boolean,
): GridCell[] {
  const probedInOrNear = cells.filter((c) => c.probed && !c.rock);
  const unprobedInZone = cells.filter((c) => !c.probed && isCellInZone(c, zone));

  const probedInZone = probedInOrNear.filter((c) => isCellInZone(c, zone));
  let bestCandidate: GridCell | undefined;
  let bestScore = -Infinity;

  const maxProbedSuit = probedInZone.reduce((m, c) => Math.max(m, c.suitability ?? 0), 0);
  if (probedInZone.length >= 2 || maxProbedSuit >= g0 + 16) {
    for (const cand of unprobedInZone) {
      const cCenter = cellCenter(cand);
      let maxNeighborSignal = -Infinity;
      for (const pc of probedInZone) {
        const pCenter = cellCenter(pc);
        const dist = Math.hypot(cCenter.x - pCenter.x, cCenter.y - pCenter.y);
        if (dist <= 19) {
          const suit = pc.suitability ?? 0;
          const haz = pc.hazardCount ?? 4;
          const sig = suit * 2.5 - haz * 2.5 + (dist < 14 ? 10 : 0);
          if (sig > maxNeighborSignal) maxNeighborSignal = sig;
        }
      }
      if (maxNeighborSignal > bestScore) {
        bestScore = maxNeighborSignal;
        bestCandidate = cand;
      }
    }
  }

  let pick = bestScore > 135 ? bestCandidate : undefined;

  // Spatial coverage probes across northern/southern halves of east zone before climbing
  if (!pick && unprobedInZone.length > 0) {
    if (probedInZone.length === 0) {
      const targetX = zone.left + (zone.right - zone.left) * 0.65;
      pick = [...unprobedInZone].sort((a, b) => {
        const ca = cellCenter(a);
        const cb = cellCenter(b);
        return Math.hypot(ca.x - targetX, ca.y - 31) - Math.hypot(cb.x - targetX, cb.y - 31);
      })[0];
    } else if (probedInZone.length === 1) {
      const targetX = zone.left + (zone.right - zone.left) * 0.65;
      pick = [...unprobedInZone].sort((a, b) => {
        const ca = cellCenter(a);
        const cb = cellCenter(b);
        return Math.hypot(ca.x - targetX, ca.y - 69) - Math.hypot(cb.x - targetX, cb.y - 69);
      })[0];
    } else {
      let maxMinDist = -1;
      for (const cand of unprobedInZone) {
        const ca = cellCenter(cand);
        let minDist = Infinity;
        for (const pc of probedInZone) {
          const cb = cellCenter(pc);
          minDist = Math.min(minDist, Math.hypot(ca.x - cb.x, ca.y - cb.y));
        }
        const { row } = parseBaseCoords(cand.id);
        const interiorBonus = row >= 1 && row <= 6 ? 2 : 0;
        if (minDist + interiorBonus > maxMinDist) {
          maxMinDist = minDist + interiorBonus;
          pick = cand;
        }
      }
    }
  }

  pick = pick ?? cells.find((c) => !c.probed);
  if (!pick) return cells;
  return probeCell(cells, truth, pick.id, g0, withSonar);
}

export function solverPickPad(
  cells: GridCell[],
  zone: { left: number; right: number },
  g0: number,
): string | null {
  const probedSafeInZone = cells.filter((c) => c.probed && !c.rock && isCellInZone(c, zone));
  const nonRockKnownInZone = cells.filter((c) => !(c.probed && c.rock) && isCellInZone(c, zone));
  const pool =
    probedSafeInZone.length > 0
      ? probedSafeInZone
      : nonRockKnownInZone.length > 0
        ? nonRockKnownInZone
        : cells.filter((c) => !(c.probed && c.rock));
  if (pool.length === 0) return null;

  const sorted = [...pool].sort((a, b) => {
    const sa = a.suitability ?? 40;
    const sb = b.suitability ?? 40;
    const passA = sa >= g0 ? 1000 : 0;
    const passB = sb >= g0 ? 1000 : 0;
    return passB + sb - (passA + sa);
  });
  return sorted[0]?.id ?? null;
}

export function activeCoverageRatio(cells: GridCell[]): number {
  const area = cells.reduce((sum, c) => sum + (c.x1 - c.x0) * (c.y1 - c.y0), 0);
  return area / 10000;
}
