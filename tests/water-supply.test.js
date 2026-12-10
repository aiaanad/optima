import test from 'node:test';
import assert from 'node:assert/strict';
import { makeMap, subdivide, generate } from '../optima/algorithms.js';
import { connectWaterSupply } from '../optima/water-supply.js';
import { Session } from '../optima/session.js';

const domain = [{ x0: 0, x1: 10, y0: 0, y1: 10 }];
const near = (a, b) => assert.ok(Math.abs(a - b) <= 1e-8, `${a} != ${b}`);

test('Стоимость связывает измеренное бурение, грунт и реальную длину трубы', () => {
  const supply = connectWaterSupply(
    makeMap([
      [7, 7],
      [7, 7],
    ]),
    { x: 2, f: 3 },
    1.5,
  );
  assert.deepEqual(supply.breakdown(6, 4), {
    foundation: 7,
    pipeLength: 8,
    pipe: 12,
    drilling: 3,
    total: 22,
  });
  near(supply.evaluate(6, 4), 22);
  assert.throws(() =>
    connectWaterSupply(
      makeMap([
        [1, 1],
        [1, 1],
      ]),
      { x: -1, f: 3 },
      1,
    ),
  );
  assert.throws(() =>
    connectWaterSupply(
      makeMap([
        [1, 1],
        [1, 1],
      ]),
      { x: 1, f: 3 },
      0,
    ),
  );
});
test('Контрфактическая проверка: та же карта, другая скважина — другой выбор K клеток', () => {
  const ground = makeMap([
    [7, 7],
    [7, 7],
  ]);
  const left = connectWaterSupply(ground, { x: 0, f: 3 }, 1.4);
  const right = connectWaterSupply(ground, { x: 10, f: 3 }, 1.4);
  const best = (supply) =>
    subdivide(domain, 2, supply.evaluate)
      .sort((a, b) => a.f - b.f)
      .slice(0, 1)
      .map((c) => c.id);
  assert.deepEqual(best(left), [0]);
  assert.deepEqual(best(right), [1]);
  assert.equal(left.well.f, right.well.f);
  near(left.minimum.x, 0);
  near(right.minimum.x, 10);
});
test('Точный эталон учитывает излом трубы между исходными узлами', () => {
  const supply = connectWaterSupply(
    makeMap([
      [5, 5],
      [5, 5],
    ]),
    { x: 3.7, f: 2 },
    1,
  );
  assert.deepEqual(supply.minimum, { x: 3.7, y: 0, f: 7 });
  near(supply.maximum, 23.3);
});
test('Эталон полной стоимости не выше значений в 9000 независимых контрольных точках', () => {
  for (let seed = 0; seed < 30; seed++) {
    const task = generate(seed);
    const supply = connectWaterSupply(task.map, { x: seed / 3, f: 4 }, task.pipeRate);
    for (let i = 0; i < 300; i++) {
      const x = ((i * 37) % 301) / 30;
      const y = ((i * 71) % 301) / 30;
      const f = supply.evaluate(x, y);
      assert.ok(f >= supply.minimum.f - 1e-8);
      assert.ok(f <= supply.maximum + 1e-8);
    }
  }
});
function survey() {
  const session = new Session('free', 0, 'normal');
  // При этом числе шагов в seed 0 подтверждены две удалённые скважины.
  for (let i = 0; i < 13; i++) session.probe(session.geo.next.index);
  return session;
}
test('Два корректных результата Геолога на одном seed меняют условия Картографа', () => {
  const left = survey(),
    right = survey();
  const candidates = left.geo.samples.filter(
    (p) => p.f - left.geo.lower <= left.task.epsilon + 1e-7,
  );
  const first = candidates[0],
    last = candidates.at(-1);
  left.chooseWell(first.x);
  right.chooseWell(last.x);
  left.finishGeologist();
  right.finishGeologist();
  assert.deepEqual(left.task.map.values, right.task.map.values);
  assert.notEqual(left.well.x, right.well.x);
  const rank = (s) =>
    [...s.cells]
      .sort((a, b) => a.f - b.f)
      .slice(0, s.task.k)
      .map((c) => c.id)
      .sort();
  assert.notDeepEqual(rank(left), rank(right));
  assert.notEqual(left.cells[0].f, right.cells[0].f);
});
test('Смена скважины сбрасывает старую сетку и лучшие точки, но сохраняет реальные варианты', () => {
  const session = survey();
  const candidates = session.geo.samples.filter(
    (p) => p.f - session.geo.lower <= session.task.epsilon + 1e-7,
  );
  session.chooseWell(candidates[0].x);
  session.finishGeologist();
  const oldSite = { ...session.gridBest };
  const ids = [...session.cells]
    .sort((a, b) => a.f - b.f)
    .slice(0, session.task.k)
    .map((c) => c.id);
  ids.forEach((id) => session.toggleCell(id));
  session.refine();
  session.revisitGeologist();
  assert.equal(session.supplyMap, null);
  assert.equal(session.cells.length, 0);
  assert.equal(session.gridBest, null);
  assert.equal(session.alternatives.length, 1);
  assert.equal(session.alternatives[0].well.x, candidates[0].x);
  session.chooseWell(candidates.at(-1).x);
  session.finishGeologist();
  assert.equal(session.rounds, 1);
  assert.equal(session.gridMeasurements, session.task.n ** 2);
  assert.deepEqual(session.regions, domain);
  assert.equal(session.selected.length, 0);
  near(session.gridBest.f, Math.min(...session.cells.map((c) => c.f)));
  assert.notEqual(oldSite.f, session.gridBest.f);
});
test('Дорогую измеренную скважину нельзя передать под видом ε-оптимальной', () => {
  const session = survey();
  const worst = session.geo.samples.reduce((a, b) => (a.f > b.f ? a : b));
  session.chooseWell(worst.x);
  assert.throws(() => session.finishGeologist(), /Условие остановки/);
  assert.equal(session.phase, 'geo');
  assert.equal(session.supplyMap, null);
});
