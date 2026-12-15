import { createRng } from './rng';
import type { GridCell, OrderGroundTruth, Point2D, Tier } from './types';

export const MAP_SIZE = 100;
export const GRID_DIM = 8;
export const BASE_CELL_SIZE = MAP_SIZE / GRID_DIM; // 12.5

export function baseCellId(row: number, col: number): string {
  return `r_${row}_c_${col}`;
}

export function rootCellId(cellId: string): string {
  const parts = cellId.split('_');
  if (parts.length >= 4) {
    return `${parts[0]}_${parts[1]}_${parts[2]}_${parts[3]}`;
  }
  return cellId;
}

export function parseBaseCoords(cellId: string): { row: number; col: number } {
  const parts = rootCellId(cellId).split('_');
  const row = Number(parts[1] ?? 0);
  const col = Number(parts[3] ?? 0);
  return { row, col };
}

export function cellCenter(cell: Pick<GridCell, 'x0' | 'x1' | 'y0' | 'y1'>): Point2D {
  return {
    x: (cell.x0 + cell.x1) / 2,
    y: (cell.y0 + cell.y1) / 2,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function generateTerrain(
  seed: number,
  tier: Tier,
  zone: { left: number; right: number },
  g0: number,
): {
  truth: OrderGroundTruth;
  sourceCellId: string;
  baseL: number;
} {
  const rng = createRng(seed * 97 + tier * 31);
  const srcRow = 1 + Math.floor(rng() * (GRID_DIM - 2));
  const minPadCol = Math.max(5, Math.ceil(zone.left / BASE_CELL_SIZE));
  const maxPadCol = Math.min(GRID_DIM - 1, Math.floor(zone.right / BASE_CELL_SIZE) - 1);
  const padCol =
    minPadCol <= maxPadCol
      ? minPadCol + Math.floor(rng() * (maxPadCol - minPadCol + 1))
      : GRID_DIM - 2;
  const padRow = 1 + Math.floor(rng() * (GRID_DIM - 2));

  // Build guaranteed rock-free corridor from (srcRow, 0) to (padRow, padCol)
  const corridorSet = new Set<string>();
  const corridorList: { row: number; col: number }[] = [];
  let r = srcRow;
  let c = 0;
  corridorSet.add(baseCellId(r, c));
  corridorList.push({ row: r, col: c });

  while (c < padCol || r !== padRow) {
    const canMoveCol = c < padCol;
    const needMoveRow = r !== padRow;
    // Complete row alignment before final 2 columns so targetCell sits directly on optimal geodesic to pad
    if (needMoveRow && (c >= padCol - 2 || rng() < 0.55)) {
      r += r < padRow ? 1 : -1;
    } else if (canMoveCol) {
      c += 1;
    }
    const id = baseCellId(r, c);
    if (!corridorSet.has(id)) {
      corridorSet.add(id);
      corridorList.push({ row: r, col: c });
    }
  }

  // Suitability grid (8x8)
  const phaseA = rng() * Math.PI * 2;
  const phaseB = rng() * Math.PI * 2;
  const rockProb = 0.12 + (tier - 1) * 0.03;
  const rockGrid: boolean[][] = [];
  const suitabilityGrid: number[][] = [];

  for (let row = 0; row < GRID_DIM; row += 1) {
    const rockRow: boolean[] = [];
    const suitRow: number[] = [];
    for (let col = 0; col < GRID_DIM; col += 1) {
      const id = baseCellId(row, col);
      const onCorridor = corridorSet.has(id);
      const isRock = !onCorridor && col > 0 && rng() < rockProb;
      rockRow.push(isRock);

      const x = (col + 0.5) * BASE_CELL_SIZE;
      const y = (row + 0.5) * BASE_CELL_SIZE;
      const distToPad = Math.hypot(row - padRow, col - padCol);
      const hill = 46 * Math.exp(-(distToPad * distToPad) / 22);
      let g =
        30 +
        hill +
        6 * Math.sin((x / MAP_SIZE) * Math.PI * 2 + phaseA) +
        4 * Math.cos((y / MAP_SIZE) * Math.PI * 2 + phaseB) +
        (rng() - 0.5) * 4;

      if (isRock) {
        g = 5;
      } else if (onCorridor && x >= zone.left) {
        g = Math.max(g, g0 + 6 + rng() * 5);
      } else if (x >= zone.left && g > g0 + 14) {
        // Keep off-corridor peaks strictly below corridor target/pad peaks
        g = g0 + 14 - rng() * 4;
      }
      suitRow.push(Math.round(clamp(g, 5, 86)));
    }
    rockGrid.push(rockRow);
    suitabilityGrid.push(suitRow);
  }

  // Guarantee highest suitability peak strictly at terrace pad (G = 94) + strong adjacent zone cells
  const padSuitRow = suitabilityGrid[padRow];
  if (padSuitRow) {
    padSuitRow[padCol] = 94;
  }
  for (const dr of [-1, 0, 1]) {
    const nr = padRow + dr;
    const nrRow = suitabilityGrid[nr];
    const nrRock = rockGrid[nr];
    if (nr >= 0 && nr < GRID_DIM && nrRow && nrRock && !nrRock[padCol]) {
      const cx = (padCol + 0.5) * BASE_CELL_SIZE;
      if (cx >= zone.left && cx <= zone.right && nr !== padRow) {
        nrRow[padCol] = Math.max(nrRow[padCol] ?? 0, g0 + 20);
      }
    }
  }

  // Cost field F(x, y) over 17x17 (16x16 grid, step 6.25) so cell centers align with exact vertices
  const cGridDim = GRID_DIM * 2; // 16
  const dimV = cGridDim + 1; // 17
  const vStep = MAP_SIZE / cGridDim; // 6.25
  const costField: number[][] = [];
  const fPhase = rng() * Math.PI * 2;
  for (let vr = 0; vr < dimV; vr += 1) {
    const fRow: number[] = [];
    for (let vc = 0; vc < dimV; vc += 1) {
      const val =
        42 +
        6 * Math.sin((vc / cGridDim) * Math.PI * 2 + fPhase) +
        5 * Math.cos((vr / cGridDim) * Math.PI * 2 - fPhase * 0.5) +
        (rng() - 0.5) * 2;
      fRow.push(Number(clamp(val, 33, 52).toFixed(2)));
    }
    costField.push(fRow);
  }

  // Choose targetCell strictly before pad along zoneCorridor so s_true is interior (never endpoint s=100)
  const zoneCorridor = corridorList.filter((pt) => {
    const cx = (pt.col + 0.5) * BASE_CELL_SIZE;
    return cx >= zone.left + 4 && cx <= zone.right - 4 && !(pt.row === padRow && pt.col === padCol);
  });
  const targetCell =
    zoneCorridor.find((pt) => pt.row === padRow && pt.col === padCol - 1) ??
    zoneCorridor[Math.max(0, zoneCorridor.length - 1)] ?? {
      row: padRow,
      col: Math.max(2, padCol - 1),
    };

  // Boost suitability on corridor cluster around targetCell (up to 86, strictly below pad=94)
  zoneCorridor.forEach((pt, idx) => {
    const progress = zoneCorridor.length > 1 ? idx / (zoneCorridor.length - 1) : 1;
    for (const dr of [-1, 0, 1]) {
      const nr = pt.row + dr;
      if (nr < 0 || nr >= GRID_DIM) continue;
      if (nr === padRow && pt.col === padCol) continue;
      if (rockGrid[nr]?.[pt.col]) continue;
      const rArr = suitabilityGrid[nr];
      if (rArr) {
        const distToTarget = Math.hypot(nr - targetCell.row, pt.col - targetCell.col);
        const boost =
          distToTarget < 0.5
            ? g0 + 24
            : distToTarget < 1.5
              ? g0 + 18
              : g0 + 10 + Math.round(progress * 8);
        rArr[pt.col] = Math.max(rArr[pt.col] ?? 0, Math.min(86, boost));
      }
    }
  });

  // Plant 2 smooth deceptive local traps inside zone / early corridor (strictly away from source and targetCell)
  const trapCells = [
    corridorList[Math.min(corridorList.length - 1, 2)],
    { row: (padRow + 3) % GRID_DIM, col: Math.max(2, padCol - 2) },
  ];
  for (const tc of trapCells) {
    if (!tc) continue;
    if (Math.hypot(tc.row - targetCell.row, tc.col - targetCell.col) < 2.2) continue;
    const tvr = tc.row * 2 + 1;
    const tvc = tc.col * 2 + 1;
    const trapMin = 23 + Math.round(rng() * 4);
    for (let vr = 0; vr < dimV; vr += 1) {
      for (let vc = 0; vc < dimV; vc += 1) {
        const dist2 = (vr - tvr) * (vr - tvr) + (vc - tvc) * (vc - tvc);
        const w = Math.exp(-dist2 / 3.5);
        const cur = costField[vr]![vc] ?? 42;
        costField[vr]![vc] = Number((cur * (1 - w) + trapMin * w).toFixed(2));
      }
    }
  }

  // Smooth Gaussian global minimum F=10 centered at targetCell center (bounded flank slope)
  const vr0 = targetCell.row * 2 + 1;
  const vc0 = targetCell.col * 2 + 1;
  for (let vr = 0; vr < dimV; vr += 1) {
    for (let vc = 0; vc < dimV; vc += 1) {
      const dist2 = (vr - vr0) * (vr - vr0) + (vc - vc0) * (vc - vc0);
      const w = Math.exp(-dist2 / 7.5);
      const cur = costField[vr]![vc] ?? 42;
      costField[vr]![vc] = Number((cur * (1 - w) + 10 * w).toFixed(2));
    }
  }

  // Compute conservative Lipschitz bound on costField
  let maxSlope = 0;
  for (let vr = 0; vr < dimV; vr += 1) {
    const rowA = costField[vr];
    const rowB = costField[vr + 1];
    if (!rowA) continue;
    for (let vc = 0; vc < dimV; vc += 1) {
      const v00 = rowA[vc] ?? 50;
      if (vc + 1 < dimV) {
        maxSlope = Math.max(maxSlope, Math.abs((rowA[vc + 1] ?? v00) - v00) / vStep);
      }
      if (rowB) {
        maxSlope = Math.max(maxSlope, Math.abs((rowB[vc] ?? v00) - v00) / vStep);
      }
    }
  }
  const baseL = Math.max(0.25, Number((maxSlope * 1.2).toFixed(2)));

  return {
    sourceCellId: baseCellId(srcRow, 0),
    baseL,
    truth: {
      suitabilityGrid,
      rockGrid,
      costField,
      guaranteedPad: {
        x: (padCol + 0.5) * BASE_CELL_SIZE,
        y: (padRow + 0.5) * BASE_CELL_SIZE,
      },
      corridorCellIds: corridorList.map((pt) => baseCellId(pt.row, pt.col)),
      pathCurve: [],
      s_true: 0,
      f_min: 10,
      L_path: baseL,
    },
  };
}

export function sampleCostField(costField: number[][], x: number, y: number): number {
  const cDim = Math.max(1, costField.length - 1);
  const cx = clamp(x, 0, MAP_SIZE);
  const cy = clamp(y, 0, MAP_SIZE);
  const gx = (cx / MAP_SIZE) * cDim;
  const gy = (cy / MAP_SIZE) * cDim;
  const c0 = Math.min(cDim - 1, Math.floor(gx));
  const r0 = Math.min(cDim - 1, Math.floor(gy));
  const tx = gx - c0;
  const ty = gy - r0;

  const row0 = costField[r0];
  const row1 = costField[r0 + 1];
  const f00 = row0?.[c0] ?? 50;
  const f10 = row0?.[c0 + 1] ?? f00;
  const f01 = row1?.[c0] ?? f00;
  const f11 = row1?.[c0 + 1] ?? f10;

  const top = f00 * (1 - tx) + f10 * tx;
  const bot = f01 * (1 - tx) + f11 * tx;
  return top * (1 - ty) + bot * ty;
}

export function sampleSuitability(suitabilityGrid: number[][], x: number, y: number): number {
  const row = clamp(Math.floor(y / BASE_CELL_SIZE), 0, GRID_DIM - 1);
  const col = clamp(Math.floor(x / BASE_CELL_SIZE), 0, GRID_DIM - 1);
  return suitabilityGrid[row]?.[col] ?? 50;
}

export function computeHazardCount(
  truth: Pick<OrderGroundTruth, 'suitabilityGrid' | 'rockGrid'>,
  row: number,
  col: number,
  g0: number,
): number {
  let hazards = 0;
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr;
      const nc = col + dc;
      if (nr < 0 || nr >= GRID_DIM || nc < 0 || nc >= GRID_DIM) continue;
      const isRock = truth.rockGrid[nr]?.[nc] ?? false;
      const g = truth.suitabilityGrid[nr]?.[nc] ?? 0;
      if (isRock || g < g0) hazards += 1;
    }
  }
  return hazards;
}

export function buildInitialCells(
  truth: Pick<OrderGroundTruth, 'suitabilityGrid' | 'rockGrid'>,
  sourceCellId: string,
  g0: number,
): GridCell[] {
  const cells: GridCell[] = [];
  for (let row = 0; row < GRID_DIM; row += 1) {
    for (let col = 0; col < GRID_DIM; col += 1) {
      const id = baseCellId(row, col);
      const isRock = truth.rockGrid[row]?.[col] ?? false;
      const isSource = id === sourceCellId;
      const suit = truth.suitabilityGrid[row]?.[col] ?? 0;
      cells.push({
        id,
        x0: col * BASE_CELL_SIZE,
        x1: (col + 1) * BASE_CELL_SIZE,
        y0: row * BASE_CELL_SIZE,
        y1: (row + 1) * BASE_CELL_SIZE,
        level: 0,
        rock: isRock,
        probed: isSource,
        suitability: isSource ? suit : null,
        hazardCount: isSource ? computeHazardCount(truth, row, col, g0) : null,
      });
    }
  }
  return cells;
}

export function probeCell(
  cells: GridCell[],
  truth: Pick<OrderGroundTruth, 'suitabilityGrid' | 'rockGrid'>,
  cellId: string,
  g0: number,
  withSonar = false,
): GridCell[] {
  const target = cells.find((c) => c.id === cellId);
  if (!target) return cells;
  const center = cellCenter(target);
  const { row, col } = parseBaseCoords(target.id);

  const neighborIds = new Set<string>();
  if (withSonar) {
    for (const [dr, dc] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < GRID_DIM && nc >= 0 && nc < GRID_DIM) {
        neighborIds.add(baseCellId(nr, nc));
      }
    }
  }

  return cells.map((cell) => {
    if (cell.id === cellId) {
      const suit = cell.rock ? 0 : sampleSuitability(truth.suitabilityGrid, center.x, center.y);
      return {
        ...cell,
        probed: true,
        suitability: suit,
        hazardCount: computeHazardCount(truth, row, col, g0),
      };
    }
    if (withSonar && !cell.probed && neighborIds.has(rootCellId(cell.id))) {
      const cPos = cellCenter(cell);
      const coords = parseBaseCoords(cell.id);
      return {
        ...cell,
        probed: true,
        suitability: cell.rock ? 0 : sampleSuitability(truth.suitabilityGrid, cPos.x, cPos.y),
        hazardCount: computeHazardCount(truth, coords.row, coords.col, g0),
      };
    }
    return cell;
  });
}
