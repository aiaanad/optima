import { createRng } from './rng';
import type { GridCell, OrderGroundTruth, Point2D, Tier } from './types';

export const MAP_SIZE = 100;
export const GRID_DIM = 8;
export const BASE_CELL_SIZE = MAP_SIZE / GRID_DIM; // 12.5
export const SUB_DIM = 32;
export const SUB_CELL_SIZE = MAP_SIZE / SUB_DIM; // 3.125 (4x4 micro-cells per base cell)

export interface RegionSummary {
  minG: number;
  maxG: number;
  allRock: boolean;
  anyRock: boolean;
  avgDrag: number;
}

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

export function summarizeRegion(
  truth: Pick<OrderGroundTruth, 'suitabilityGrid' | 'rockGrid' | 'dragGrid'>,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
): RegionSummary {
  const mc0 = clamp(Math.round(x0 / SUB_CELL_SIZE), 0, SUB_DIM - 1);
  const mc1 = clamp(Math.round(x1 / SUB_CELL_SIZE) - 1, mc0, SUB_DIM - 1);
  const mr0 = clamp(Math.round(y0 / SUB_CELL_SIZE), 0, SUB_DIM - 1);
  const mr1 = clamp(Math.round(y1 / SUB_CELL_SIZE) - 1, mr0, SUB_DIM - 1);

  let allRock = true;
  let anyRock = false;
  let minNonRock = Infinity;
  let maxNonRock = -Infinity;

  for (let mr = mr0; mr <= mr1; mr += 1) {
    const rRow = truth.rockGrid[mr];
    const sRow = truth.suitabilityGrid[mr];
    for (let mc = mc0; mc <= mc1; mc += 1) {
      const isRock = rRow?.[mc] ?? false;
      const g = sRow?.[mc] ?? 0;
      if (isRock) {
        anyRock = true;
      } else {
        allRock = false;
        if (g < minNonRock) minNonRock = g;
        if (g > maxNonRock) maxNonRock = g;
      }
    }
  }

  const bc0 = clamp(Math.floor((x0 + 0.01) / BASE_CELL_SIZE), 0, GRID_DIM - 1);
  const bc1 = clamp(Math.floor((x1 - 0.01) / BASE_CELL_SIZE), bc0, GRID_DIM - 1);
  const br0 = clamp(Math.floor((y0 + 0.01) / BASE_CELL_SIZE), 0, GRID_DIM - 1);
  const br1 = clamp(Math.floor((y1 - 0.01) / BASE_CELL_SIZE), br0, GRID_DIM - 1);

  let dragSum = 0;
  let dragCnt = 0;
  for (let br = br0; br <= br1; br += 1) {
    for (let bc = bc0; bc <= bc1; bc += 1) {
      dragSum += truth.dragGrid[br]?.[bc] ?? 1;
      dragCnt += 1;
    }
  }

  return {
    minG: allRock ? 0 : Math.round(minNonRock),
    maxG: allRock ? 0 : Math.round(maxNonRock),
    allRock,
    anyRock,
    avgDrag: dragCnt > 0 ? Number((dragSum / dragCnt).toFixed(2)) : 1,
  };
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

  const validPadRows: number[] = [];
  for (let r = 1; r < GRID_DIM - 1; r += 1) {
    if (Math.abs(r - srcRow) >= 2) validPadRows.push(r);
  }
  const padRow =
    validPadRows[Math.floor(rng() * validPadRows.length)] ?? (srcRow <= 3 ? 5 : 1);

  // Clean bypass corridor: from (srcRow, 0) move vertically along col=0 to padRow, then east to padCol.
  const corridorSet = new Set<string>();
  const corridorList: { row: number; col: number }[] = [];
  const pushCorridor = (row: number, col: number) => {
    const id = baseCellId(row, col);
    if (!corridorSet.has(id)) {
      corridorSet.add(id);
      corridorList.push({ row, col });
    }
  };

  pushCorridor(srcRow, 0);
  let r = srcRow;
  while (r !== padRow) {
    r += r < padRow ? 1 : -1;
    pushCorridor(r, 0);
  }
  for (let c = 1; c <= padCol; c += 1) {
    pushCorridor(padRow, c);
  }

  // Direct interior silt basin (~, drag=2.65) separating the greedy east shortcut from the clean col=0/padRow perimeter bypass
  const shortcutSet = new Set<string>();
  const turnCol = Math.max(2, padCol - 1);
  const minR = Math.min(srcRow, padRow);
  const maxR = Math.max(srcRow, padRow);
  for (let row = minR; row <= maxR; row += 1) {
    if (row === padRow) continue;
    for (let col = 1; col <= turnCol; col += 1) {
      const id = baseCellId(row, col);
      if (!corridorSet.has(id)) shortcutSet.add(id);
    }
  }

  const baseRockGrid: boolean[][] = [];
  const dragGrid: number[][] = [];
  const rockProb = 0.14 + (tier - 1) * 0.04;

  for (let row = 0; row < GRID_DIM; row += 1) {
    const rRow: boolean[] = [];
    const dRow: number[] = [];
    for (let col = 0; col < GRID_DIM; col += 1) {
      const id = baseCellId(row, col);
      const onCorridor = corridorSet.has(id);
      const onShortcut = shortcutSet.has(id);
      const isRock = !onCorridor && !onShortcut && col > 0 && rng() < rockProb;
      rRow.push(isRock);
      dRow.push(onShortcut ? 2.65 : 1.0);
    }
    baseRockGrid.push(rRow);
    dragGrid.push(dRow);
  }

  // Build 32x32 suitabilityGrid & rockGrid with sharp mixed micro-cells inside coarse 8x8 blocks
  const phaseA = rng() * Math.PI * 2;
  const phaseB = rng() * Math.PI * 2;
  const suitabilityGrid: number[][] = [];
  const rockGrid: boolean[][] = [];

  for (let mr = 0; mr < SUB_DIM; mr += 1) {
    const sRow: number[] = [];
    const rRow: boolean[] = [];
    const br = Math.floor(mr / 4);
    const lr = mr % 4;
    for (let mc = 0; mc < SUB_DIM; mc += 1) {
      const bc = Math.floor(mc / 4);
      const lc = mc % 4;
      const baseRock = baseRockGrid[br]?.[bc] ?? false;
      if (baseRock) {
        rRow.push(true);
        sRow.push(5);
        continue;
      }

      const x = (mc + 0.5) * SUB_CELL_SIZE;
      const y = (mr + 0.5) * SUB_CELL_SIZE;
      const distToPad = Math.hypot(br - padRow, bc - padCol);
      const hill = 42 * Math.exp(-(distToPad * distToPad) / 18);
      const wave =
        7 * Math.sin((x / MAP_SIZE) * Math.PI * 3 + phaseA) +
        5 * Math.cos((y / MAP_SIZE) * Math.PI * 3 + phaseB);

      const isSourceBlock = br === srcRow && bc === 0;
      const inZoneX = x >= zone.left;

      // Plant sub-cell weak silt and sub-cell rock spikes in coarse blocks so level-0 cells appear mixed/risky
      let subRock = false;
      let g = 34 + hill + wave + (rng() - 0.5) * 6;

      if (!isSourceBlock && inZoneX) {
        const checker = (lr + lc) % 2 === 0;
        if (br === padRow && bc === padCol) {
          const cleanQuadR = (seed + padRow) % 2;
          const cleanQuadC = (seed + padCol) % 2;
          const qr = Math.floor(lr / 2);
          const qc = Math.floor(lc / 2);
          if (qr === cleanQuadR && qc === cleanQuadC) {
            const subIdx = (lr % 2) * 2 + (lc % 2);
            g = subIdx === 0 ? 94 : subIdx === 1 ? 88 : subIdx === 2 ? 84 : Math.max(g0 + 4, 74);
          } else if (qr !== cleanQuadR && qc !== cleanQuadC && lr % 2 === 1 && lc % 2 === 1) {
            subRock = true;
            g = 5;
          } else {
            g = 28 + Math.round(rng() * 14);
          }
        } else if (br === padRow && bc === padCol - 1) {
          if (lr === 3 && lc === 3) {
            subRock = true;
            g = 5;
          } else {
            const evenSub = (lr + lc) % 2 === 0;
            g = evenSub ? 36 + Math.round(rng() * 10) : 74 + Math.round(rng() * 6);
          }
        } else {
          if (!corridorSet.has(baseCellId(br, bc)) && lr === 3 && lc === 3 && rng() < 0.75) {
            subRock = true;
            g = 5;
          } else if (checker) {
            g = Math.min(g0 - 12, 24 + Math.round(rng() * 16));
          } else {
            g = Math.min(72, Math.max(46, Math.round(34 + hill)));
          }
        }
      }

      rRow.push(subRock);
      sRow.push(Math.round(clamp(g, 5, 94)));
    }
    suitabilityGrid.push(sRow);
    rockGrid.push(rRow);
  }

  // Locate exact center of the clean quadrant in padCell
  const cleanQuadR = (seed + padRow) % 2;
  const cleanQuadC = (seed + padCol) % 2;
  const guarMr = padRow * 4 + cleanQuadR * 2;
  const guarMc = padCol * 4 + cleanQuadC * 2;

  // Cost field F(x, y) over 17x17 (16x16 grid, step 6.25)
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

  const zoneCorridor = corridorList.filter((pt) => {
    const cx = (pt.col + 0.5) * BASE_CELL_SIZE;
    return cx >= zone.left + 4 && cx <= zone.right - 4 && !(pt.row === padRow && pt.col === padCol);
  });
  const targetCell =
    zoneCorridor.find((pt) => pt.row === padRow && pt.col === padCol - 1) ??
    zoneCorridor.find((pt) => pt.row === padRow && pt.col === Math.max(2, padCol - 2)) ??
    zoneCorridor[Math.max(0, zoneCorridor.length - 1)] ?? {
      row: padRow,
      col: Math.max(2, padCol - 1),
    };

  // Plant 2 smooth deceptive local traps strictly away from targetCell
  const trapCells = [
    corridorList[Math.min(corridorList.length - 1, 2)],
    { row: (padRow + 3) % GRID_DIM, col: Math.max(2, padCol - 2) },
  ];
  for (const tc of trapCells) {
    if (!tc) continue;
    if (Math.hypot(tc.row - targetCell.row, tc.col - targetCell.col) < 2.2) continue;
    const tvr = tc.row * 2 + 1;
    const tvc = tc.col * 2 + 1;
    const trapMin = 15 + Math.round(rng() * 3);
    for (let vr = 0; vr < dimV; vr += 1) {
      for (let vc = 0; vc < dimV; vc += 1) {
        const dist2 = (vr - tvr) * (vr - tvr) + (vc - tvc) * (vc - tvc);
        const w = Math.exp(-dist2 / 3.5);
        const cur = costField[vr]![vc] ?? 42;
        costField[vr]![vc] = Number((cur * (1 - w) + trapMin * w).toFixed(2));
      }
    }
  }

  // Smooth Gaussian global minimum F=10 centered at targetCell center
  const vr0 = targetCell.row * 2 + 1;
  const vc0 = targetCell.col * 2 + 1;
  for (let vr = 0; vr < dimV; vr += 1) {
    for (let vc = 0; vc < dimV; vc += 1) {
      const dist2 = (vr - vr0) * (vr - vr0) + (vc - vc0) * (vc - vc0);
      const w = Math.exp(-dist2 / 4.2);
      const cur = costField[vr]![vc] ?? 42;
      costField[vr]![vc] = Number((cur * (1 - w) + 10 * w).toFixed(2));
    }
  }

  // Conservative Lipschitz bound on costField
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
      dragGrid,
      costField,
      guaranteedPad: {
        x: (guarMc + 0.5) * SUB_CELL_SIZE,
        y: (guarMr + 0.5) * SUB_CELL_SIZE,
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
  const dim = suitabilityGrid.length > 0 ? suitabilityGrid.length : SUB_DIM;
  const step = MAP_SIZE / dim;
  const row = clamp(Math.floor(y / step), 0, dim - 1);
  const col = clamp(Math.floor(x / step), 0, dim - 1);
  return suitabilityGrid[row]?.[col] ?? 50;
}

export function computeHazardCount(
  truth: Pick<OrderGroundTruth, 'suitabilityGrid' | 'rockGrid' | 'dragGrid'>,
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
      const sum = summarizeRegion(
        truth,
        nc * BASE_CELL_SIZE,
        (nc + 1) * BASE_CELL_SIZE,
        nr * BASE_CELL_SIZE,
        (nr + 1) * BASE_CELL_SIZE,
      );
      if (sum.allRock || sum.maxG < g0) hazards += 1;
    }
  }
  return hazards;
}

export function buildInitialCells(
  truth: Pick<OrderGroundTruth, 'suitabilityGrid' | 'rockGrid' | 'dragGrid'>,
  sourceCellId: string,
  g0: number,
): GridCell[] {
  const cells: GridCell[] = [];
  for (let row = 0; row < GRID_DIM; row += 1) {
    for (let col = 0; col < GRID_DIM; col += 1) {
      const id = baseCellId(row, col);
      const x0 = col * BASE_CELL_SIZE;
      const x1 = (col + 1) * BASE_CELL_SIZE;
      const y0 = row * BASE_CELL_SIZE;
      const y1 = (row + 1) * BASE_CELL_SIZE;
      const sum = summarizeRegion(truth, x0, x1, y0, y1);
      const isSource = id === sourceCellId;
      cells.push({
        id,
        x0,
        x1,
        y0,
        y1,
        level: 0,
        rock: sum.allRock,
        subRock: isSource ? sum.anyRock && !sum.allRock : false,
        probed: isSource,
        suitability: isSource ? sum.minG : null,
        maxSuitability: isSource ? sum.maxG : null,
        drag: isSource ? sum.avgDrag : null,
        hazardCount: isSource ? computeHazardCount(truth, row, col, g0) : null,
      });
    }
  }
  return cells;
}

export function probeCell(
  cells: GridCell[],
  truth: Pick<OrderGroundTruth, 'suitabilityGrid' | 'rockGrid' | 'dragGrid'>,
  cellId: string,
  g0: number,
  withSonar = false,
): GridCell[] {
  const target = cells.find((c) => c.id === cellId);
  if (!target) return cells;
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
    if (cell.id === cellId || (withSonar && !cell.probed && neighborIds.has(rootCellId(cell.id)))) {
      const sum = summarizeRegion(truth, cell.x0, cell.x1, cell.y0, cell.y1);
      const coords = parseBaseCoords(cell.id);
      return {
        ...cell,
        probed: true,
        rock: sum.allRock,
        subRock: sum.anyRock && !sum.allRock,
        suitability: sum.allRock ? 0 : sum.minG,
        maxSuitability: sum.allRock ? 0 : sum.maxG,
        drag: sum.avgDrag,
        hazardCount: computeHazardCount(truth, coords.row, coords.col, g0),
      };
    }
    return cell;
  });
}
