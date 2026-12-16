import { it, expect } from 'vitest';
import { routes } from './routes';
import { orders, order } from '../src/campaign/orders';
import { fresh, play } from '../src/state/game';
import { begin, act, clean, remaining, best } from '../src/state/expedition';
import { energy, solverAnneal, valid } from '../src/core/board';
import { ground, quote } from '../src/core/profile';
import { createRng } from '../../prototype/src/core/rng';
import { record } from '../src/campaign/records';

it('сравнение методов при общем входе в каждый этап', () => {
  const smart = [0, 0, 0, 0],
    random = [0, 0, 0, 0];
  for (const c of orders) {
    const a = begin(c, []),
      rng = createRng(c.seed * 31);
    function apply(s: string) {
      const [key, v] = s.split(':');
      act(c, a, key!, Number(v ?? 0));
    }
    for (const s of routes[c.id - 1]!) {
      if (s.startsWith('pad:')) {
        const possible = a.active.filter((x) => !x.rock);
        random[0]! += Number(clean(possible[Math.floor(rng() * possible.length)]!, a.g));
        apply(s);
        smart[0]! += Number(clean(a.pad!, a.g));
        expect(a).not.toHaveProperty('truth');
        expect(a).not.toHaveProperty('minima');
        continue;
      }
      if (s.startsWith('beacon:')) {
        const r = structuredClone(a);
        const cells = r.base.map((x, i) => (x.rock ? -1 : i)).filter((i) => i >= 0);
        act(c, r, 'beacon', cells[Math.floor(rng() * cells.length)]!);
        act(c, r, 'wave', Number(rng() < 0.5));
        random[1]! += r.aco!.bestCost;
      }
      if (s === 'pay') {
        smart[1]! += a.aco!.bestCost;
        expect(a.report).toBeNull();
      }
      if (s.startsWith('drill:') && a.known.length === a.kept.length * 2) {
        const r = structuredClone(a);
        for (const _ of routes[c.id - 1]!.filter((k) => k.startsWith('drill:'))) {
          const iv = r.kept[Math.floor(rng() * r.kept.length)]!;
          act(c, r, 'drill', iv.x0 + rng() * (iv.x1 - iv.x0));
        }
        const p = ground(c, r.aco!.bestPathPoints, r.initial);
        random[2]! += best(r).f - p.min;
      }
      apply(s);
      if (s === 'board') {
        const r = structuredClone(a);
        const ref = solverAnneal(a.board!, c.seed);
        expect(valid(ref)).toBe(true);
        expect(ref.cycles).toBe(14);
        for (const _ of routes[c.id - 1]!.filter((k) => k === 'cycle')) {
          if (rng() < 0.5) act(c, r, 'heat', Number(rng() < 0.5));
          act(c, r, 'cycle', 0);
        }
        while (r.board!.temp > 8) act(c, r, 'heat', 0);
        random[3]! += energy(r.board!);
      }
    }
    smart[2]! += a.report!.error;
    smart[3]! += energy(a.board!);
    if (c.id > 15) expect(record(c.id, a).rank).toBeTruthy();
  }
  console.log('Карта / ACO / ошибка / нагрузка', smart, random);
  expect(smart[0]!).toBeGreaterThan(random[0]!);
  for (let i = 1; i < 4; i++) expect(smart[i]!).toBeLessThan(random[i]!);
});
it('удаление лучшего участка меняет цену, эталон остаётся', () => {
  const c = order(7),
    a = begin(c, []);
  for (const s of routes[6]!) {
    if (s === 'pay') break;
    const [k, v] = s.split(':');
    act(c, a, k!, Number(v ?? 0));
  }
  const p = ground(c, a.aco!.bestPathPoints, a.initial);
  const idx = a.initial.findIndex((d) => d.x0 <= p.minima[0]! && p.minima[0]! <= d.x1);
  act(c, a, 'keep', idx);
  expect(a.kept).toHaveLength(1);
  expect(a.initial).toHaveLength(2);
  act(c, a, 'pay', 0);
  const s = (a.kept[0]!.x0 + a.kept[0]!.x1) / 2;
  const before = remaining(c, a),
    cost = quote(c, a.kept, a.known, a.kit, s).cost;
  act(c, a, 'drill', s);
  expect(before - remaining(c, a)).toBeCloseTo(cost);
  act(c, a, 'board', 0);
  act(c, a, 'cycle', 0);
  act(c, a, 'submit', 0);
  expect(a.report!.minima).toEqual(p.minima);
  expect(a.report!.checks[1]).toBe(false);
});
it.each([
  [0, 3, 6],
  [6, 3, 0],
  [3, 0, 6],
])('баланс покупок с приоритетом %i', (...branch: number[]) => {
  const g = fresh();
  play(g, 'open');
  play(g, 'enter');
  for (let id = 1; id <= 15; id++) {
    play(g, 'tools');
    for (const b of branch) for (let i = 0; i < 3; i++) play(g, 'buy:' + (b + i));
    play(g, 'close');
    expect(g.credits).toBeGreaterThanOrEqual(0);
    play(g, 'select:' + id);
    const steps = routes[id - 1]!;
    for (const key of steps) {
      play(g, key);
      if (key === 'board') break;
    }
    for (let i = 0; i < order(id).cycles; i++) {
      play(g, 'cycle');
      if (energy(g.active!.board!) <= order(id).target) break;
    }
    while (g.active!.board!.temp > 8) play(g, 'heat:0');
    play(g, 'submit');
    expect(g.active?.report?.pass, 'заказ ' + id + ' комплект ' + g.kit).toBe(true);
    play(g, 'back');
    play(g, 'enter');
  }
  expect(g.kit.length).toBe(9);
});
