import { pointOnCurve } from '../../../prototype/src/core/aco';
import { createRng } from '../../../prototype/src/core/rng';
import { computeIntervalsState, isInsideIntervals } from '../../../prototype/src/core/geologist';
import type { Interval, KnownPoint, Point2D } from '../../../prototype/src/core/types';
import { segments } from './route';
import type { Contract } from '../campaign/types';
export const L = 1.6;
export const money = (x: number) => Math.round(x * 100) / 100;
export const free = (balance: number, mount: number, pipe: number) => money(balance - mount - pipe);
export const width = (d: Interval[]) => d.reduce((s, v) => s + v.x1 - v.x0, 0);
export const ends = (d: Interval[]) => [...new Set(d.flatMap((v) => [v.x0, v.x1]))];
export function price(
  c: Contract,
  d: Interval[],
  k: number,
  kit: number[],
  edge = false,
  hit = false,
) {
  const rate = 7 * c.salt * (1 + 0.08 * k) * (1 + (0.25 * width(d)) / 100);
  return money(
    rate * (kit.includes(4) ? 0.85 : 1) * (edge && kit.includes(5) ? 0.65 : 1) * (hit ? 0.8 : 1),
  );
}
export function estimate(c: Contract, d: Interval[], kit: number[]) {
  const n = ends(d).length;
  const cost = money(ends(d).reduce((s, _, i) => s + price(c, d, i + 1, kit, true), 0));
  return { cost, next: price(c, d, n + 1, kit) };
}
export function forecasts(known: KnownPoint[], kept: Interval[]) {
  return computeIntervalsState(known, kept, L).sort((a, b) => a.R - b.R);
}
export function quote(c: Contract, d: Interval[], known: KnownPoint[], kit: number[], s: number) {
  const t = forecasts(known, d)[0];
  const hit =
    !!t && s >= t.a && s <= t.b && Math.abs(t.xStar - s) <= Math.min(0.4, (t.b - t.a) * 0.12);
  return { hit, cost: price(c, d, known.length + 1, kit, false, hit) };
}
export type Basin = Point2D & { floor: number };
// Нижняя огибающая сглаженных конусов. В каждом отрезке достаточно проверить
// проекции центров и концы. Область оценки неизменна после исключений.
export function profile(path: Point2D[], initial: Interval[], wells: Basin[]) {
  const parts = segments(path),
    W = parts.reduce((s, p) => s + p.length, 0);
  function value(s: number) {
    const pt = pointOnCurve(path, s, W);
    return Math.min(...wells.map((w) => w.floor + L * (Math.hypot(pt.x - w.x, pt.y - w.y, 1) - 1)));
  }
  const candidates = ends(initial);
  for (const { a, b, length, start } of parts)
    for (const w of wells) {
      const u = ((b.x - a.x) * (w.x - a.x) + (b.y - a.y) * (w.y - a.y)) / length;
      const x = start + Math.max(0, Math.min(length, u));
      if (isInsideIntervals(x, initial)) candidates.push(x);
    }
  const min = Math.min(...candidates.map(value));
  const minima = [...new Set(candidates.filter((s) => value(s) <= min + 1e-7))];
  function audit(s: number, tol: number) {
    const iv = initial.find((i) => s >= i.x0 && s <= i.x1);
    if (!iv) return { slope: Infinity, gentle: false, precise: false };
    const f = value(s);
    const slopes = [Math.max(s - 0.01, iv.x0), Math.min(s + 0.01, iv.x1)]
      .filter((x) => x !== s)
      .map((x) => (f - value(x)) / Math.abs(x - s));
    const gentle = Math.max(0, ...slopes) <= L * 0.55;
    return {
      slope: Math.max(0, ...slopes),
      gentle,
      precise: f - min <= tol * min || minima.some((x) => Math.abs(s - x) <= tol * W),
    };
  }
  function assess(s: number, tol: number) {
    const d = audit(s, tol);
    return d.gentle && d.precise;
  }
  return { value, minima, min, audit, assess, W };
}
export function ground(c: Contract, path: Point2D[], initial: Interval[], classic = false) {
  const rng = createRng(c.seed * 67);
  const W = segments(path).reduce((s, p) => s + p.length, 0);
  const wells = initial.flatMap((i, k) => {
    const double = c.id === 13 || c.id === 18 || (!classic && [10, 12, 15].includes(c.id));
    return (double ? [0.21, 0.77] : [0.32 + rng() * 0.36]).map((u, j) => ({
      ...pointOnCurve(path, i.x0 + u * (i.x1 - i.x0), W),
      floor:
        12 +
        Math.floor(rng() * 4) +
        (k === c.seed % initial.length ? 0 : 6) +
        (double && !j ? 3 : 0),
    }));
  });
  return profile(path, initial, wells);
}
