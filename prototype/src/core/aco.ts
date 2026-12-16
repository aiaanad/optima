import {
  BASE_CELL_SIZE,
  GRID_DIM,
  baseCellId,
  parseBaseCoords,
  rootCellId,
  sampleCostField,
} from './terrain';
import type {
  AcoEdge,
  AcoState,
  GridCell,
  Interval,
  OrderGroundTruth,
  Point2D,
} from './types';

const EPS = 1e-9;
const TAU_INIT = 0.15;
const TAU_STALE = 8.0;
const TAU_MIN = 0.15;
const TAU_MAX = 8.0;
const BEACON_BOOST = 4.0;
const ANT_COUNT = 16;

interface BaseNodeInfo {
  id: string;
  row: number;
  col: number;
  rock: boolean;
  kept: boolean;
  suitability: number;
  drag: number;
  center: Point2D;
}

function buildBaseNodeMap(
  cells: GridCell[],
  truth: Pick<OrderGroundTruth, 'rockGrid' | 'suitabilityGrid' | 'dragGrid'>,
): Map<string, BaseNodeInfo> {
  const keptSuitByRoot = new Map<string, number[]>();
  for (const cell of cells) {
    const rid = rootCellId(cell.id);
    const arr = keptSuitByRoot.get(rid) ?? [];
    if (cell.suitability !== null) arr.push(cell.suitability);
    keptSuitByRoot.set(rid, arr);
  }

  const map = new Map<string, BaseNodeInfo>();
  for (let row = 0; row < GRID_DIM; row += 1) {
    for (let col = 0; col < GRID_DIM; col += 1) {
      const id = baseCellId(row, col);
      let allRock = true;
      for (let lr = 0; lr < 4; lr += 1) {
        for (let lc = 0; lc < 4; lc += 1) {
          if (!(truth.rockGrid[row * 4 + lr]?.[col * 4 + lc] ?? false)) {
            allRock = false;
            break;
          }
        }
        if (!allRock) break;
      }
      const probedVals = keptSuitByRoot.get(id);
      const avgProbed =
        probedVals && probedVals.length > 0
          ? probedVals.reduce((a, b) => a + b, 0) / probedVals.length
          : 50;
      const drag = truth.dragGrid[row]?.[col] ?? 1.0;
      map.set(id, {
        id,
        row,
        col,
        rock: allRock,
        kept: keptSuitByRoot.has(id),
        suitability: allRock ? 0 : avgProbed,
        drag,
        center: {
          x: (col + 0.5) * BASE_CELL_SIZE,
          y: (row + 0.5) * BASE_CELL_SIZE,
        },
      });
    }
  }
  return map;
}

function edgeKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function computePipeSurcharge(
  pathIds: string[],
  dragGrid: number[][],
): number {
  let bogCells = 0;
  for (const id of pathIds) {
    const { row, col } = parseBaseCoords(id);
    if ((dragGrid[row]?.[col] ?? 1) > 1.5) {
      bogCells += 1;
    }
  }
  return Math.min(28, bogCells * 4);
}

export function initAco(
  cells: GridCell[],
  truth: Pick<OrderGroundTruth, 'rockGrid' | 'suitabilityGrid' | 'dragGrid'>,
  sourceCellId: string,
  padCellId: string,
): AcoState {
  const nodes = buildBaseNodeMap(cells, truth);
  const edges: AcoEdge[] = [];
  const seen = new Set<string>();
  const srcRoot = rootCellId(sourceCellId);

  for (const node of nodes.values()) {
    if (node.rock) continue;
    for (const [dr, dc] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const) {
      const nr = node.row + dr;
      const nc = node.col + dc;
      if (nr < 0 || nr >= GRID_DIM || nc < 0 || nc >= GRID_DIM) continue;
      const nId = baseCellId(nr, nc);
      const neighbor = nodes.get(nId);
      if (!neighbor || neighbor.rock) continue;
      const key = edgeKey(node.id, nId);
      if (seen.has(key)) continue;
      seen.add(key);

      const dist = BASE_CELL_SIZE;
      const avgG = (node.suitability + neighbor.suitability) / 2;
      const dragFactor = (node.drag + neighbor.drag) / 2;
      const cost = dist * dragFactor * (1 + 0.6 * ((100 - avgG) / 100));
      const onGreedyTrail =
        (node.drag > 1.5 && neighbor.drag > 1.5) ||
        ((node.id === srcRoot || neighbor.id === srcRoot) && (node.drag > 1.5 || neighbor.drag > 1.5));
      const pheromone = onGreedyTrail ? TAU_STALE : TAU_INIT;
      edges.push({
        from: node.id < nId ? node.id : nId,
        to: node.id < nId ? nId : node.id,
        pheromone,
        cost,
      });
    }
  }

  return {
    mode: 'exploit',
    beacons: [],
    edges,
    bestPathIds: [],
    bestPathPoints: [],
    bestCost: Infinity,
    pipeSurcharge: 0,
    iterations: 0,
  };
}

export function setAcoMode(aco: AcoState, mode: 'explore' | 'exploit'): AcoState {
  return { ...aco, mode };
}

export function addAcoBeacon(aco: AcoState, cellId: string, maxBeacons: number): AcoState {
  const root = rootCellId(cellId);
  if (aco.beacons.includes(root)) {
    return {
      ...aco,
      beacons: aco.beacons.filter((b) => b !== root),
    };
  }
  const nextBeacons = [...aco.beacons, root].slice(-Math.max(1, maxBeacons));
  const boostedEdges = aco.edges.map((e) => {
    if (e.from === root || e.to === root) {
      return {
        ...e,
        pheromone: Math.min(TAU_MAX, e.pheromone + BEACON_BOOST),
      };
    }
    return e;
  });
  return {
    ...aco,
    beacons: nextBeacons,
    edges: boostedEdges,
  };
}

function bfsFallbackPath(
  adj: Map<string, Array<{ to: string; cost: number }>>,
  start: string,
  goal: string,
): { ids: string[]; cost: number } | null {
  const queue: string[] = [start];
  const prev = new Map<string, string | null>([[start, null]]);

  while (queue.length > 0) {
    const cur = queue.shift();
    if (!cur) break;
    if (cur === goal) break;
    const neighbors = adj.get(cur) ?? [];
    for (const edge of neighbors) {
      if (!prev.has(edge.to)) {
        prev.set(edge.to, cur);
        queue.push(edge.to);
      }
    }
  }
  if (!prev.has(goal)) return null;

  const path: string[] = [];
  let cur: string | null = goal;
  while (cur) {
    path.push(cur);
    cur = prev.get(cur) ?? null;
  }
  path.reverse();

  let cost = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const u = path[i]!;
    const v = path[i + 1]!;
    const edge = (adj.get(u) ?? []).find((e) => e.to === v);
    cost += edge?.cost ?? BASE_CELL_SIZE;
  }
  return { ids: path, cost };
}

export function stepAco(
  aco: AcoState,
  cells: GridCell[],
  truth: Pick<OrderGroundTruth, 'rockGrid' | 'suitabilityGrid' | 'dragGrid'>,
  sourceCellId: string,
  padCellId: string,
  rng: () => number,
  waves = 6,
): AcoState {
  const nodes = buildBaseNodeMap(cells, truth);
  const start = rootCellId(sourceCellId);
  const goal = rootCellId(padCellId);
  const goalNode = nodes.get(goal);
  if (!goalNode || goalNode.rock) return aco;

  const alpha = aco.mode === 'explore' ? 0.65 : 2.25;
  const beta = aco.mode === 'explore' ? 1.75 : 1.05;
  const rho = aco.mode === 'explore' ? 0.34 : 0.14;
  const Q = 120;

  const edges = aco.edges.map((e) => {
    const nA = nodes.get(e.from);
    const nB = nodes.get(e.to);
    const avgG = ((nA?.suitability ?? 50) + (nB?.suitability ?? 50)) / 2;
    const keptFactor = nA?.kept && nB?.kept ? 0.88 : nA?.kept || nB?.kept ? 0.96 : 1.12;
    const dragFactor = ((nA?.drag ?? 1) + (nB?.drag ?? 1)) / 2;
    return {
      ...e,
      cost: BASE_CELL_SIZE * keptFactor * dragFactor * (1 + 0.6 * ((100 - avgG) / 100)),
    };
  });

  const edgeByKey = new Map<string, AcoEdge>();
  const adj = new Map<string, Array<{ to: string; cost: number; localEtaCost: number; key: string }>>();
  for (const e of edges) {
    const k = edgeKey(e.from, e.to);
    edgeByKey.set(k, { ...e });
    const nA = nodes.get(e.from);
    const nB = nodes.get(e.to);
    const dragFactor = ((nA?.drag ?? 1) + (nB?.drag ?? 1)) / 2;
    // In exploit mode ants blindly follow old trails; in explore mode scouts actually feel viscous silt resistance
    const localEtaCost =
      aco.mode === 'exploit'
        ? e.cost / (1 + 0.65 * Math.max(0, dragFactor - 1))
        : e.cost;

    const listA = adj.get(e.from) ?? [];
    listA.push({ to: e.to, cost: e.cost, localEtaCost, key: k });
    adj.set(e.from, listA);

    const listB = adj.get(e.to) ?? [];
    listB.push({ to: e.from, cost: e.cost, localEtaCost, key: k });
    adj.set(e.to, listB);
  }

  let bestPathIds: string[] = [];
  let bestCost = Infinity;
  let lastWavePathIds: string[] = [];
  let lastWaveCost = Infinity;
  const beaconSet = new Set(aco.beacons);
  const beaconNodes: BaseNodeInfo[] = [];
  for (const b of aco.beacons) {
    const bn = nodes.get(b);
    if (bn) beaconNodes.push(bn);
  }

  for (let w = 0; w < waves; w += 1) {
    const deposits = new Map<string, number>();

    for (let ant = 0; ant < ANT_COUNT; ant += 1) {
      let cur = start;
      const visited = new Set<string>([cur]);
      const path: string[] = [cur];
      let pathCost = 0;

      for (let hop = 0; hop < 36; hop += 1) {
        if (cur === goal) break;
        const candidates = adj.get(cur) ?? [];
        if (candidates.length === 0) break;

        const curNode = nodes.get(cur);
        const curDist2 = curNode
          ? (goalNode.center.x - curNode.center.x) ** 2 +
            (goalNode.center.y - curNode.center.y) ** 2
          : 10000;

        let activeCands = 0;
        let totalWeight = 0;
        const candList: typeof candidates = [];
        const candWeights: number[] = [];

        for (let ci = 0; ci < candidates.length; ci += 1) {
          const cand = candidates[ci]!;
          if (visited.has(cand.to)) continue;
          const edge = edgeByKey.get(cand.key);
          const tau = edge ? edge.pheromone : TAU_INIT;
          const nextNode = nodes.get(cand.to);
          const nextDist2 = nextNode
            ? (goalNode.center.x - nextNode.center.x) ** 2 +
              (goalNode.center.y - nextNode.center.y) ** 2
            : 10000;
          const progress = nextDist2 < curDist2 ? 2.4 : 0.55;

          let beaconGuide = 1.0;
          if (beaconSet.has(cand.to)) {
            beaconGuide = aco.mode === 'explore' ? 4.8 : 2.1;
          } else if (
            aco.mode === 'explore' &&
            beaconNodes.length > 0 &&
            curNode &&
            nextNode &&
            nextNode.drag <= 1.5
          ) {
            let bestCur2 = Infinity;
            let bestNext2 = Infinity;
            for (let bi = 0; bi < beaconNodes.length; bi += 1) {
              const bn = beaconNodes[bi]!;
              if (visited.has(bn.id)) continue;
              const dc2 =
                (bn.center.x - curNode.center.x) ** 2 + (bn.center.y - curNode.center.y) ** 2;
              const dn2 =
                (bn.center.x - nextNode.center.x) ** 2 + (bn.center.y - nextNode.center.y) ** 2;
              if (dc2 < bestCur2) bestCur2 = dc2;
              if (dn2 < bestNext2) bestNext2 = dn2;
            }
            if (bestCur2 < Infinity) {
              beaconGuide = bestNext2 < bestCur2 ? 2.1 : 0.7;
            }
          }

          const eta = (1 / cand.localEtaCost) * progress * beaconGuide;
          const wVal = Math.pow(tau, alpha) * Math.pow(eta, beta);
          candList.push(cand);
          candWeights.push(wVal);
          totalWeight += wVal;
          activeCands += 1;
        }

        if (activeCands === 0) break;

        let r = rng() * (totalWeight > EPS ? totalWeight : 1);
        let chosen = candList[0]!;
        for (let i = 0; i < activeCands; i += 1) {
          r -= candWeights[i] ?? 0;
          if (r <= 0) {
            chosen = candList[i]!;
            break;
          }
        }

        visited.add(chosen.to);
        path.push(chosen.to);
        pathCost += chosen.cost;
        cur = chosen.to;
      }

      if (cur === goal) {
        if (pathCost < bestCost) {
          bestCost = pathCost;
          bestPathIds = path;
        }
        if (w === waves - 1 && pathCost < lastWaveCost) {
          lastWaveCost = pathCost;
          lastWavePathIds = path;
        }
        const delta = Q / Math.max(1, pathCost);
        for (let i = 0; i < path.length - 1; i += 1) {
          const k = edgeKey(path[i]!, path[i + 1]!);
          deposits.set(k, (deposits.get(k) ?? 0) + delta);
        }
      }
    }

    for (const [k, edge] of edgeByKey.entries()) {
      const nextTau = (1 - rho) * edge.pheromone + (deposits.get(k) ?? 0);
      edge.pheromone = Math.max(TAU_MIN, Math.min(TAU_MAX, nextTau));
    }
  }

  if (lastWavePathIds.length >= 2) {
    bestPathIds = lastWavePathIds;
    bestCost = lastWaveCost;
  } else if (bestPathIds.length === 0) {
    if (aco.bestPathIds.length >= 2) {
      bestPathIds = aco.bestPathIds;
      bestCost = aco.bestCost;
    } else {
      const fb = bfsFallbackPath(adj, start, goal);
      if (fb) {
        bestPathIds = fb.ids;
        bestCost = fb.cost;
      }
    }
  }

  const bestPathPoints: Point2D[] = bestPathIds.map((id) => {
    const node = nodes.get(id);
    if (node) return node.center;
    const coords = parseBaseCoords(id);
    return {
      x: (coords.col + 0.5) * BASE_CELL_SIZE,
      y: (coords.row + 0.5) * BASE_CELL_SIZE,
    };
  });

  const pipeSurcharge = computePipeSurcharge(bestPathIds, truth.dragGrid);

  return {
    ...aco,
    edges: Array.from(edgeByKey.values()),
    bestPathIds,
    bestPathPoints,
    bestCost,
    pipeSurcharge,
    iterations: aco.iterations + waves,
  };
}

export function pointOnCurve(curve: Point2D[], s: number, W: number): Point2D {
  if (curve.length === 0) return { x: 0, y: 50 };
  if (curve.length === 1) return curve[0]!;

  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < curve.length - 1; i += 1) {
    const a = curve[i]!;
    const b = curve[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segLens.push(len);
    totalLen += len;
  }
  if (totalLen <= EPS) return curve[0]!;

  const targetDist = Math.max(0, Math.min(1, s / W)) * totalLen;
  let acc = 0;
  for (let i = 0; i < segLens.length; i += 1) {
    const len = segLens[i]!;
    if (acc + len >= targetDist - EPS || i === segLens.length - 1) {
      const a = curve[i]!;
      const b = curve[i + 1]!;
      const t = len <= EPS ? 0 : Math.max(0, Math.min(1, (targetDist - acc) / len));
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      };
    }
    acc += len;
  }
  return curve[curve.length - 1]!;
}

export function evaluateProfileAlongCurve(
  curve: Point2D[],
  costField: number[][],
  s: number,
  W: number,
): number {
  const pt = pointOnCurve(curve, s, W);
  return sampleCostField(costField, pt.x, pt.y);
}

export function unrollPathTo1D(
  curve: Point2D[],
  activeCells: GridCell[],
  truth: Pick<OrderGroundTruth, 'costField'>,
  zone: { left: number; right: number },
  W: number,
): {
  D_j: Interval[];
  s_true: number;
  f_min: number;
  L_path: number;
} {
  const samples = 1024;
  const values: number[] = [];
  let fMin = Infinity;
  let sTrue = 0;
  let maxLocalSlope = 0;

  for (let i = 0; i <= samples; i += 1) {
    const s = (i / samples) * W;
    const f = evaluateProfileAlongCurve(curve, truth.costField, s, W);
    values.push(f);
    if (f < fMin) {
      fMin = f;
      sTrue = s;
    }
    if (i > 0) {
      const ds = W / samples;
      maxLocalSlope = Math.max(maxLocalSlope, Math.abs(f - (values[i - 1] ?? f)) / ds);
    }
  }

  const intervalSamples = 400;
  const ds = W / intervalSamples;
  const rawIntervals: Interval[] = [];
  let curStart: number | null = null;

  for (let i = 0; i < intervalSamples; i += 1) {
    const sMid = (i + 0.5) * ds;
    const pt = pointOnCurve(curve, sMid, W);
    const inZone = pt.x >= zone.left - EPS && pt.x <= zone.right + EPS;
    const inKept =
      inZone &&
      activeCells.some(
        (c) =>
          !c.rock &&
          pt.x >= c.x0 - EPS &&
          pt.x <= c.x1 + EPS &&
          pt.y >= c.y0 - EPS &&
          pt.y <= c.y1 + EPS,
      );

    if (inKept) {
      if (curStart === null) curStart = i * ds;
    } else if (curStart !== null) {
      rawIntervals.push({
        x0: Number(curStart.toFixed(3)),
        x1: Number((i * ds).toFixed(3)),
      });
      curStart = null;
    }
  }
  if (curStart !== null) {
    rawIntervals.push({
      x0: Number(curStart.toFixed(3)),
      x1: W,
    });
  }

  const cleanIntervals = rawIntervals.filter((iv) => iv.x1 - iv.x0 >= 1.0);
  const D_j = cleanIntervals.length > 0 ? cleanIntervals : rawIntervals;

  return {
    D_j,
    s_true: Number(sTrue.toFixed(4)),
    f_min: Number(fMin.toFixed(4)),
    L_path: Math.max(0.25, Number((maxLocalSlope * 1.15).toFixed(3))),
  };
}
