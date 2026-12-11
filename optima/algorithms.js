// Чистые функции: без DOM, таймеров и игрового состояния.
export const TOL = 1e-7;

// Только ошибки выбора игрока; ошибки данных и программы не перехватываются как учебные.
export class DecisionError extends Error {}
export function random(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = Math.imul(value ^ (value >>> 15), value | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function finite(value, label) {
  if (!Number.isFinite(value)) throw new Error(label + ': требуется конечное число');
}
export function makeTerrain(knots) {
  if (knots.length < 2) throw new Error('Нужны хотя бы два узла');
  knots = knots.map((p) => ({ x: p.x, f: p.f }));
  let slope = 0;
  knots.forEach((p, i) => {
    finite(p.x, 'x');
    finite(p.f, 'f');
    if (i) {
      const a = knots[i - 1];
      if (p.x <= a.x) throw new Error('Узлы должны строго возрастать');
      slope = Math.max(slope, Math.abs(p.f - a.f) / (p.x - a.x));
    }
  });
  const L = Math.max(0.1, Math.ceil(slope * 10) / 10);
  return {
    knots,
    L,
    // Минимум линейного отрезка достигается на конце, поэтому это точный эталон.
    minimum: knots.reduce((a, b) => (b.f < a.f ? b : a)),
    evaluate(x) {
      finite(x, 'x');
      if (x < knots[0].x || x > knots.at(-1).x) throw new Error('Точка вне участка');
      const i = knots.findIndex((p, i) => i > 0 && x <= p.x);
      const a = knots[i - 1],
        b = knots[i];
      return a.f + (b.f - a.f) * ((x - a.x) / (b.x - a.x));
    },
  };
}
export function piyavskii(samples, L) {
  finite(L, 'L');
  if (L <= 0 || samples.length < 2) throw new Error('Нужны L > 0 и два замера');
  const sorted = samples.map((p) => ({ ...p })).sort((a, b) => a.x - b.x);
  sorted.forEach((p) => {
    finite(p.x, 'x');
    finite(p.f, 'f');
  });
  const intervals = [];
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1],
      b = sorted[i],
      width = b.x - a.x;
    if (width <= 0) throw new Error('Повторяющийся замер');
    if (Math.abs(b.f - a.f) > L * width + TOL) throw new Error('Замеры противоречат выбранному L');
    const R = (a.f + b.f - L * width) / 2;
    const x = (a.x + b.x) / 2 - (b.f - a.f) / (2 * L);
    intervals.push({ a, b, R, x, index: i - 1 });
  }
  const best = sorted.reduce((a, b) => (b.f < a.f ? b : a));
  const next = intervals.reduce((a, b) => (b.R < a.R ? b : a));
  return {
    samples: sorted,
    intervals,
    best,
    next,
    lower: next.R,
    gap: Math.max(0, best.f - next.R),
  };
}
export function lowerAt(samples, L, x) {
  return Math.max(...samples.map((p) => p.f - L * Math.abs(x - p.x)));
}
export function sampleInterval(state, index, evaluate, L) {
  const chosen = state.intervals[index];
  if (!chosen || chosen.R > state.lower + TOL)
    throw new DecisionError('Выберите интервал с наименьшей нижней оценкой R');
  if (state.samples.some((p) => Math.abs(p.x - chosen.x) < 1e-12))
    throw new Error('Точность машинных вычислений исчерпана');
  return piyavskii([...state.samples, { x: chosen.x, f: evaluate(chosen.x) }], L);
}
export function subdivide(regions, n, evaluate) {
  if (!Number.isInteger(n) || n < 2 || n > 10 || !regions.length)
    throw new Error('Некорректная сетка');
  const cells = [];
  for (const [regionIndex, r] of regions.entries()) {
    [r.x0, r.x1, r.y0, r.y1].forEach((v) => finite(v, 'Граница'));
    if (r.x1 <= r.x0 || r.y1 <= r.y0) throw new Error('Пустая область');
    const dx = (r.x1 - r.x0) / n,
      dy = (r.y1 - r.y0) / n;
    for (let gy = 0; gy < n; gy++)
      for (let gx = 0; gx < n; gx++) {
        const x0 = r.x0 + gx * dx,
          y0 = r.y0 + gy * dy;
        const x1 = r.x0 + (gx + 1) * dx,
          y1 = r.y0 + (gy + 1) * dy;
        const x = (x0 + x1) / 2,
          y = (y0 + y1) / 2,
          f = evaluate(x, y);
        finite(f, 'f(x,y)');
        cells.push({ id: cells.length, regionIndex, gx, gy, x0, x1, y0, y1, x, y, f });
      }
  }
  return cells;
}
export function retain(cells, ids, k) {
  if (!Number.isInteger(k) || k < 1 || k > cells.length) throw new Error('Некорректное K');
  const selected = cells.filter((c) => ids.includes(c.id));
  if (new Set(ids).size !== k || ids.length !== k || selected.length !== k)
    throw new DecisionError('Нужно выбрать ровно K разных клеток');
  const threshold = [...cells].sort((a, b) => a.f - b.f)[k - 1].f;
  if (selected.some((c) => c.f > threshold + TOL))
    throw new DecisionError('Сохраняйте K клеток с наименьшими измеренными значениями');
  // Каждая клетка остаётся отдельной областью. Промежутки между ними не возвращаются.
  return selected.map(({ x0, x1, y0, y1 }) => ({ x0, x1, y0, y1 }));
}
export function cellWidth(cells) {
  return Math.max(...cells.map((c) => Math.max(c.x1 - c.x0, c.y1 - c.y0)));
}
export function makeMap(values) {
  if (values.length < 2 || values.some((row) => row.length !== values.length))
    throw new Error('Нужна квадратная карта');
  values = values.map((row) =>
    row.map((v) => {
      finite(v, 'Высота');
      return v;
    }),
  );
  const n = values.length - 1;
  let minimum = { x: 0, y: 0, f: Infinity };
  values.forEach((row, y) =>
    row.forEach((f, x) => {
      if (f < minimum.f) minimum = { x: (x * 10) / n, y: (y * 10) / n, f };
    }),
  );
  return {
    values,
    minimum,
    evaluate(x, y) {
      finite(x, 'x');
      finite(y, 'y');
      if (x < 0 || x > 10 || y < 0 || y > 10) throw new Error('Точка вне карты');
      const sx = (x * n) / 10,
        sy = (y * n) / 10;
      const ix = Math.min(n - 1, Math.floor(sx)),
        iy = Math.min(n - 1, Math.floor(sy));
      const tx = sx - ix,
        ty = sy - iy;
      return (
        (1 - ty) * ((1 - tx) * values[iy][ix] + tx * values[iy][ix + 1]) +
        ty * ((1 - tx) * values[iy + 1][ix] + tx * values[iy + 1][ix + 1])
      );
    },
  };
}
export function generate(seed, difficulty = 'normal') {
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295)
    throw new Error('Seed: целое число от 0 до 4294967295');
  const config = {
    normal: { knots: 6, epsilon: 1.2, n: 3, k: 2, resolution: 0.4, pipeRate: 1.4 },
    hard: { knots: 9, epsilon: 0.7, n: 4, k: 2, resolution: 0.2, pipeRate: 1.8 },
    expert: { knots: 12, epsilon: 0.4, n: 4, k: 3, resolution: 0.12, pipeRate: 2 },
  }[difficulty];
  if (!config) throw new Error('Неизвестная сложность');
  const rng = random(seed),
    center = 1 + rng() * 8;
  const knots = Array.from({ length: config.knots }, (_, i) => {
    const x = (i * 10) / (config.knots - 1);
    return { x, f: 3 + Math.round((0.18 * (x - center) ** 2 + rng() * 9) * 100) / 100 };
  });
  const cx = rng() * 8 + 1,
    cy = rng() * 8 + 1;
  const terrain = makeTerrain(knots);
  const map = makeMap(
    Array.from({ length: 9 }, (_, y) =>
      Array.from(
        { length: 9 },
        (_, x) =>
          Math.round((2 + 0.2 * ((x * 1.25 - cx) ** 2 + (y * 1.25 - cy) ** 2) + rng() * 7) * 100) /
          100,
      ),
    ),
  );
  return { seed, difficulty, ...config, terrain, map };
}
