import test from 'node:test';
import assert from 'node:assert/strict';
import { DecisionError, TOL } from '../optima/algorithms.js';
import { Session } from '../optima/session.js';

function finishGeologist(session) {
  while (session.geo.gap > session.task.epsilon + TOL) {
    session.probe(session.geo.next.index);
  }
  session.finishGeologist();
}

test('Неверное решение не меняет фазу, замеры или журнал', () => {
  const session = new Session('story', 101, 'normal', 0);
  assert.throws(() => session.finishGeologist(), DecisionError);
  assert.equal(session.phase, 'geo');
  session.probe(0);
  session.probe(session.geo.next.index);
  const before = session.geo;
  const historyLength = session.history.length;
  const wrong = session.geo.intervals.find((interval) => interval.R > session.geo.lower + TOL);
  assert.ok(wrong);
  assert.throws(() => session.probe(wrong.index), DecisionError);
  assert.equal(session.geo, before);
  assert.equal(session.history.length, historyLength);
});
test('Картограф считает измерения отдельно, выбор можно снять и заменить', () => {
  const session = new Session('free', 0, 'hard');
  finishGeologist(session);
  assert.equal(session.gridMeasurements, session.task.n ** 2);
  session.toggleCell(0);
  session.toggleCell(1);
  assert.throws(() => session.toggleCell(2), DecisionError);
  session.toggleCell(0);
  session.toggleCell(2);
  assert.deepEqual(session.selected, [1, 2]);
  assert.throws(() => session.toggleCell(999), RangeError);
});
test('Этапы нельзя пропускать или выполнять повторно', () => {
  const session = new Session('training', 101, 'normal');
  assert.throws(() => session.finish(), /недоступно/);
  assert.throws(() => session.refine(), /недоступно/);
  finishGeologist(session);
  assert.throws(() => session.probe(0), /недоступно/);
  assert.throws(() => session.finishGeologist(), /недоступно/);
});
test('Лучший замер предыдущей сетки не теряется при уточнении', () => {
  const session = new Session('free', 577, 'expert');
  finishGeologist(session);
  const previousBest = session.gridBest.f;
  const best = [...session.cells].sort((a, b) => a.f - b.f).slice(0, session.task.k);
  best.forEach((cell) => session.toggleCell(cell.id));
  session.refine();
  assert.equal(session.rounds, 2);
  assert.equal(session.gridMeasurements, (1 + session.task.k) * session.task.n ** 2);
  assert.ok(session.gridBest.f <= previousBest);
  assert.deepEqual(session.selected, []);
});
