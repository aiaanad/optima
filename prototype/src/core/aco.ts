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
const TAU_INIT = 1.0;
const TAU_MIN = 0.15;
const TAU_MAX = 8.0;
const BEACON_BOOST = 2.5;
const ANT_COUNT = 16;

interface BaseNodeInfo {
  id: string;
  row: number;
  col: number;
  rock: boolean;
  kept: boolean;
  suitability: number;
  center: Point2D;
}

function buildBaseNodeMap(
  cells: GridCell[],
  truth: Pick<OrderGroundTruth, 'rockGrid' | 'suitabilityGrid'>,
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
      const isRock = truth.rockGrid[row]?.[col] ?? false;
      const probedVals = keptSuitByRoot.get(id);
      const avgProbed =
        probedVals && probedVals.length > 0
          ? probedVals.reduce((a, b) => a + b, 0) / probedVals.length
          : 50; // Unknown cells use neutral proxy until probed!
      map.set(id, {
        id,
        row,
        col,
        rock: isRock,
        kept: keptSuitByRoot.has(id),
        suitability: isRock ? 0 : avgProbed,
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

export function initAco(
  cells: GridCell[],
  truth: Pick<OrderGroundTruth, 'rockGrid' | 'suitabilityGrid'>,
  sourceCellId: string,
  padCellId: string,
): AcoState {
  const nodes = buildBaseNodeMap(cells, truth);
  const edges: AcoEdge[] = [];
  const seen = new Set<string>();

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
      const cost = dist * (1 + 0.6 * ((100 - avgG) / 100));
      edges.push({
        from: node.id < nId ? node.id : nId,
        to: node.id < nId ? nId : node.id,
        pheromone: TAU_INIT,
        cost,
      });
    }
  }

  void sourceCellId;
  void padCellId;

  return {
    mode: 'explore',
    beacons: [],
    edges,
    bestPathIds: [],
    bestPathPoints: [],
    bestCost: Infinity,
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
  truth: Pick<OrderGroundTruth, 'rockGrid' | 'suitabilityGrid'>,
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

  const alpha = aco.mode === 'explore' ? 0.8 : 1.8;
  const beta = aco.mode === 'explore' ? 1.6 : 1.2;
  const rho = aco.mode === 'explore' ? 0.25 : 0.15;
  const Q = 120;

  // Refresh edge costs using latest probed suitability and kept status
  const edges = aco.edges.map((e) => {
    const nA = nodes.get(e.from);
    const nB = nodes.get(e.to);
    const avgG = ((nA?.suitability ?? 50) + (nB?.suitability ?? 50)) / 2;
    const keptFactor = nA?.kept && nB?.kept ? 0.65 : nA?.kept || nB?.kept ? 0.9 : 1.45;
    return {
      ...e,
      cost: BASE_CELL_SIZE * keptFactor * (1 + 0.6 * ((100 - avgG) / 100)),
    };
  });

  const edgeByKey = new Map<string, AcoEdge>();
  const adj = new Map<string, Array<{ to: string; cost: number; key: string }>>();
  for (const e of edges) {
    const k = edgeKey(e.from, e.to);
    edgeByKey.set(k, { ...e });
    const listA = adj.get(e.from) ?? [];
    listA.push({ to: e.to, cost: e.cost, key: k });
    adj.set(e.from, listA);

    const listB = adj.get(e.to) ?? [];
    listB.push({ to: e.from, cost: e.cost, key: k });
    adj.set(e.to, listB);
  }

  let bestPathIds = aco.bestPathIds;
  let bestCost = aco.bestCost;
  const beaconSet = new Set(aco.beacons);

  for (let w = 0; w < waves; w += 1) {
    const deposits = new Map<string, number>();

    for (let ant = 0; ant < ANT_COUNT; ant += 1) {
      let cur = start;
      const visited = new Set<string>([cur]);
      const path: string[] = [cur];
      let pathCost = 0;

      for (let hop = 0; hop < 36; hop += 1) {
        if (cur === goal) break;
        const candidates = (adj.get(cur) ?? []).filter((n) => !visited.has(n.to));
        if (candidates.length === 0) break;

        const curNode = nodes.get(cur);
        const curDist = curNode
          ? Math.hypot(goalNode.center.x - curNode.center.x, goalNode.center.y - curNode.center.y)
          : 100;

        const weights = candidates.map((cand) => {
          const edge = edgeByKey.get(cand.key);
          const tau = edge ? edge.pheromone : TAU_INIT;
          const nextNode = nodes.get(cand.to);
          const nextDist = nextNode
            ? Math.hypot(
                goalNode.center.x - nextNode.center.x,
                goalNode.center.y - nextNode.center.y,
              )
            : 100;
          const progress = nextDist < curDist ? 2.4 : 0.45;
          const beaconBonus = beaconSet.has(cand.to) ? 1.5 : 1.0;
          const eta = (1 / cand.cost) * progress * beaconBonus;
          return Math.pow(tau, alpha) * Math.pow(eta, beta);
        });

        const total = weights.reduce((a, b) => a + b, 0);
        let r = rng() * (total > EPS ? total : 1);
        let chosen = candidates[0]!;
        for (let i = 0; i < candidates.length; i += 1) {
          r -= weights[i] ?? 0;
          if (r <= 0) {
            chosen = candidates[i]!;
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
        const delta = Q / Math.max(1, pathCost);
        for (let i = 0; i < path.length - 1; i += 1) {
          const k = edgeKey(path[i]!, path[i + 1]!);
          deposits.set(k, (deposits.get(k) ?? 0) + delta);
        }
      }
    }

    // Evaporate and deposit
    for (const [k, edge] of edgeByKey.entries()) {
      const nextTau = (1 - rho) * edge.pheromone + (deposits.get(k) ?? 0);
      edge.pheromone = Math.max(TAU_MIN, Math.min(TAU_MAX, nextTau));
    }
  }

  // Fallback BFS if stochastic ants did not connect on sparse attempt
  if (bestPathIds.length === 0) {
    const fb = bfsFallbackPath(adj, start, goal);
    if (fb) {
      bestPathIds = fb.ids;
      bestCost = fb.cost;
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

  return {
    ...aco,
    edges: Array.from(edgeByKey.values()),
    bestPathIds,
    bestPathPoints,
    bestCost,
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

  // Extract disconnected 1D intervals where curve passes through kept activeCells AND zone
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

  // Filter ultra-tiny sliver intervals (< 1.0 unit) if larger intervals exist
  const cleanIntervals = rawIntervals.filter((iv) => iv.x1 - iv.x0 >= 1.0);
  const D_j = cleanIntervals.length > 0 ? cleanIntervals : rawIntervals;

  return {
    D_j,
    s_true: Number(sTrue.toFixed(4)),
    f_min: Number(fMin.toFixed(4)),
    L_path: Math.max(0.25, Number((maxLocalSlope * 1.15).toFixed(3))),
  };
}
