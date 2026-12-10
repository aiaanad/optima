import test from 'node:test';
import assert from 'node:assert/strict';
import {
  makeTerrain,
  makeMap,
  generate,
  piyavskii,
  sampleInterval,
  lowerAt,
  subdivide,
  retain,
  cellWidth,
} from '../optima/algorithms.js';
const near = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);
const domain = { x0: 0, x1: 10, y0: 0, y1: 10 };

test('Пиявский: ручной контроль формул на V-образной функции', () => {
  const terrain = makeTerrain([
    { x: 0, f: 4 },
    { x: 4, f: 0 },
    { x: 10, f: 6 },
  ]);
  near(terrain.L, 1);
  let s = piyavskii(
    [
      { x: 0, f: 4 },
      { x: 10, f: 6 },
    ],
    1,
  );
  near(s.lower, 0);
  near(s.next.x, 4);
  near(s.gap, 4);
  s = sampleInterval(s, 0, terrain.evaluate, 1);
  near(s.best.f, 0);
  near(s.gap, 0);
});
test('Пиявский: равные характеристики разрешают любой минимальный интервал', () => {
  const s = piyavskii(
    [
      { x: 0, f: 2 },
      { x: 5, f: 2 },
      { x: 10, f: 2 },
    ],
    1,
  );
  assert.doesNotThrow(() => sampleInterval(s, 1, () => 2, 1));
});
test('Пиявский: ошибочный выбор не делает замер и не меняет входное состояние', () => {
  const s = piyavskii(
    [
      { x: 0, f: 1 },
      { x: 5, f: 2 },
      { x: 10, f: 3 },
    ],
    1,
  );
  const before = JSON.stringify(s);
  assert.throws(
    () =>
      sampleInterval(
        s,
        1,
        () => {
          throw Error('Не должны измерять');
        },
        1,
      ),
    /наименьшей/,
  );
  assert.equal(JSON.stringify(s), before);
});
test('Пиявский: заниженный L, дубликаты и нечисловые данные отклоняются', () => {
  assert.throws(
    () =>
      piyavskii(
        [
          { x: 0, f: 0 },
          { x: 1, f: 2 },
        ],
        1,
      ),
    /противоречат/,
  );
  assert.throws(
    () =>
      piyavskii(
        [
          { x: 0, f: 0 },
          { x: 0, f: 0 },
        ],
        1,
      ),
    /Повтор/,
  );
  assert.throws(
    () =>
      piyavskii(
        [
          { x: 0, f: NaN },
          { x: 1, f: 0 },
        ],
        1,
      ),
    /конечное/,
  );
  assert.throws(() =>
    piyavskii(
      [
        { x: 0, f: 0 },
        { x: 1, f: 0 },
      ],
      0,
    ),
  );
});
test('Рельеф: минимум и интерполяция точные, L ограничивает каждый склон', () => {
  const t = makeTerrain([
    { x: 0, f: 5 },
    { x: 2, f: 1 },
    { x: 10, f: 9 },
  ]);
  near(t.evaluate(0), 5);
  near(t.evaluate(1), 3);
  near(t.evaluate(10), 9);
  near(t.L, 2);
  near(t.minimum.f, 1);
  assert.throws(() => t.evaluate(-1));
  assert.throws(() =>
    makeTerrain([
      { x: 1, f: 0 },
      { x: 0, f: 0 },
    ]),
  );
});
test('Пиявский: гарантия ошибки и нижней оценки на 900 процедурных задачах', () => {
  for (const d of ['normal', 'hard', 'expert'])
    for (let seed = 0; seed < 300; seed++) {
      const t = generate(seed, d),
        { state, steps } = solveGeo(t.terrain, t.epsilon);
      assert.ok(steps < 100, `${d}/${seed}: затянутый поиск`);
      assert.ok(state.lower <= t.terrain.minimum.f + 1e-7);
      assert.ok(state.best.f - t.terrain.minimum.f <= state.gap + 1e-7);
      assert.ok(state.gap <= t.epsilon + 1e-7);
      for (let i = 0; i <= 100; i++)
        assert.ok(lowerAt(state.samples, t.terrain.L, i / 10) <= t.terrain.evaluate(i / 10) + 1e-7);
    }
});
test('Генерация воспроизводится, seed 0 допустим, другие seed меняют задачу', () => {
  const a = generate(0),
    b = generate(0),
    c = generate(1);
  assert.deepEqual(a.terrain.knots, b.terrain.knots);
  assert.deepEqual(a.map.values, b.map.values);
  assert.notDeepEqual(a.terrain.knots, c.terrain.knots);
  assert.throws(() => generate(-1));
  assert.throws(() => generate(1.5));
  assert.throws(() => generate(4294967296));
  assert.throws(() => generate(0, 'wrong'));
});
test('Карта: билинейная интерполяция и точный минимум в узле', () => {
  const m = makeMap([
    [4, 8],
    [0, 12],
  ]);
  near(m.evaluate(5, 5), 6);
  near(m.evaluate(10, 10), 12);
  near(m.evaluate(0, 10), 0);
  assert.deepEqual(m.minimum, { x: 0, y: 10, f: 0 });
  for (let y = 0; y <= 10; y++)
    for (let x = 0; x <= 10; x++) assert.ok(m.evaluate(x, y) >= m.minimum.f);
});
test('Сетка: измеряется каждый центр, размеры и количество корректны', () => {
  let calls = 0;
  const cells = subdivide([domain], 2, (x, y) => {
    calls++;
    return x + y;
  });
  assert.equal(calls, 4);
  assert.equal(cells.length, 4);
  near(cells[0].x, 2.5);
  near(cells[0].y, 2.5);
  near(cells[0].f, 5);
  near(cellWidth(cells), 5);
});
test('Сетка: две раздельные области не склеиваются в прямоугольник', () => {
  const cells = subdivide([domain], 3, (x, y) => ((x < 4 && y < 4) || (x > 6 && y > 6) ? 0 : 100));
  const regions = retain(cells, [0, 8], 2);
  const children = subdivide(regions, 3, (x, y) => x + y);
  assert.equal(children.length, 18);
  near(
    children.reduce((sum, c) => sum + (c.x1 - c.x0) * (c.y1 - c.y0), 0),
    200 / 9,
  );
  assert.ok(
    children.every(
      (c) =>
        (c.x1 <= 10 / 3 + 1e-8 && c.y1 <= 10 / 3 + 1e-8) ||
        (c.x0 >= 20 / 3 - 1e-8 && c.y0 >= 20 / 3 - 1e-8),
    ),
  );
});
test('Сетка: K лучших из всего набора; равенства, ошибки и дубликаты', () => {
  const cells = subdivide([domain], 2, (x, y) => x + y);
  assert.equal(retain(cells, [0, 2], 2).length, 2);
  assert.equal(retain(cells, [0, 1], 2).length, 2);
  assert.throws(() => retain(cells, [0, 3], 2), /наименьшими/);
  assert.throws(() => retain(cells, [0, 0], 2));
  assert.throws(() => retain(cells, [99, 0], 2));
  assert.throws(() => retain(cells, [], 0));
  assert.throws(() => subdivide([domain], 1, () => 0));
});
test('Сетка: 300 задач достигают пространственной точности без лимита ходов', () => {
  for (const d of ['normal', 'hard', 'expert'])
    for (let seed = 0; seed < 100; seed++) {
      const t = generate(seed, d);
      let regions = [domain],
        lastWidth = Infinity,
        cells,
        rounds = 0;
      do {
        cells = subdivide(regions, t.n, t.map.evaluate);
        assert.ok(cellWidth(cells) < lastWidth);
        lastWidth = cellWidth(cells);
        regions = retain(
          cells,
          [...cells]
            .sort((a, b) => a.f - b.f)
            .slice(0, t.k)
            .map((c) => c.id),
          t.k,
        );
        assert.ok(++rounds < 10);
      } while (cellWidth(cells) > t.resolution);
    }
});
test('Контрпример: сужение сетки может навсегда потерять глобальный минимум', () => {
  const values = Array.from({ length: 5 }, () => Array(5).fill(20));
  values[0][0] = 0;
  for (let y = 2; y < 5; y++) for (let x = 2; x < 5; x++) values[y][x] = 5;
  const m = makeMap(values);
  let regions = [domain],
    best = Infinity;
  for (let round = 0; round < 5; round++) {
    const cells = subdivide(regions, 2, m.evaluate);
    const chosen = [...cells].sort((a, b) => a.f - b.f)[0];
    best = Math.min(best, chosen.f);
    regions = retain(cells, [chosen.id], 1);
  }
  near(m.minimum.f, 0);
  near(best, 5);
  assert.ok(regions[0].x0 >= 5 && regions[0].y0 >= 5);
});

function solveGeo(terrain, epsilon) {
  let state = piyavskii([terrain.knots[0], terrain.knots.at(-1)], terrain.L);
  let steps = 0;
  while (state.gap > epsilon + 1e-7) {
    if (++steps > 20000) throw new Error('Превышен защитный предел итераций');
    state = sampleInterval(state, state.next.index, terrain.evaluate, terrain.L);
  }
  return { state, steps };
}
