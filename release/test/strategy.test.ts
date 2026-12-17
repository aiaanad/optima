import { it, expect } from 'vitest';
import { fresh, play } from '../src/state/game';
import { encode, restore } from '../src/state/save';
import { routes } from './routes';
import { energy, shift, at, empty, lock } from '../src/core/board';
import { trend } from '../src/ui/telemetry';
import { order } from '../src/campaign/orders';
import { forecasts } from '../src/core/profile';
import { field } from '../src/ui/field';
import { inProbe } from '../src/state/cartographer';
function setup(id: number) {
  const g = fresh();
  g.id = id;
  const r = routes[id - 1]!;
  for (const k of r.slice(0, r.indexOf('pay'))) play(g, k);
  return g;
}
it('график показывает минимум только пройденных шагов и начальную предукладку', () => {
  const g = setup(1);
  play(g, 'pay');
  play(g, 'board');
  const board = g.active!.board!;
  const c = order(1);
  expect(trend({ ...board, history: [] }, c)).not.toMatch(/Infinity|NaN/);
  const history = [c.target + 2, c.target + 1, c.target + 2, c.target];
  const chart = trend({ ...board, history }, c);
  const record = chart.split('points="')[2]!.split('"')[0]!.split(' ').map(p=>Number(p.split(',')[1]));
  expect(record).toEqual([10, 38, 38, 66]);
});
it('перенос расходует один нагрев, защищает LOCK и не изменяет исходное поле', () => {
  const g = setup(1);
  for (const k of ['pay','board','cycle']) play(g,k);
  const b = g.active!.board!, copy = structuredClone(b);
  const from = at(b.modules[0]!), to = empty(b)[0]!;
  expect(shift(b,from,to).heats).toBe(b.heats-1);
  expect(shift(b,from,b.inputs[0]!)).toBe(b);
  const fixed=lock(b,from);
  expect(shift(fixed,from,to)).toBe(fixed);
  expect(b).toEqual(copy);
});
it('сравнение фиксированных стратегий без ручной сборки', () => {
  const results: number[] = [];
  for (const n of [0, 1, 2, 3, -1]) {
    let passed = 0;
    for (let id = 1; id <= 15; id++) {
      const c = order(id),
        g = setup(id),
        a = g.active!;
      play(g, 'pay');
      if (n < 0) {
        for (const k of routes[id - 1]!.filter((k) => k.startsWith('drill:'))) play(g, k);
      } else
        for (let j = 0; j < n; j++) {
          const t = forecasts(a.known, a.kept)[0];
          if (t) play(g, 'drill:' + t.xStar);
        }
      play(g, 'board');
      const board = () => a.board!;
      while (
        board().cycles < c.cycles &&
        (!board().cycles || board().partial || energy(board()) > c.target)
      )
        play(g, 'single');
      while (board().temp > 8) play(g, 'heat:0');
      play(g, 'submit');
      passed += Number(a.report!.pass);
    }
    results.push(passed);
  }
  console.log('0, 1, 2, 3 пробы и контрольное бурение с авто', results);
  expect(results[0]).toBe(0);
  expect(results[2]).toBeLessThanOrEqual(7);
  expect(results[3]).toBeLessThanOrEqual(10);
  expect(results[4]).toBeLessThanOrEqual(12);
});
it('платные действия и ручная сборка доступны, исключение и LOCK используются', () => {
  const ids = routes.slice(0, 15);
  for (const prefix of ['keep:', 'lock:', 'move:'])
    expect(ids.filter((r) => r.some((k) => k.startsWith(prefix))).length).toBeGreaterThanOrEqual(3);
  for (const [i, r] of routes.entries()) {
    const g = fresh();
    g.id = i + 1;
    for (const k of r) {
      if (g.active && g.active.stage !== 'map' && g.active.stage !== 'pipe') {
        const controls = field(g)
          .split('<button ')
          .slice(1)
          .map((x) => x.split('>')[0]!);
        expect(
          controls.some((b) => b.includes('data-do="' + k + '"') && !b.includes('disabled')),
          '№ ' + (i + 1) + ' ' + k,
        ).toBe(true);
      }
      play(g, k);
    }
  }
});
it('Эхо-щуп и область обычного зонда', () => {
  for (const [i, n, m] of [
    [0, 4, 6],
    [27, 9, 13],
    [3, 6, 9],
  ] as const) {
    for (const sonar of [false, true])
      expect(
        Array.from({ length: 64 }, (_, j) => j).filter((j) => inProbe(j, i, sonar)),
      ).toHaveLength(sonar ? m : n);
  }
});
it('эхо участка однократно, не меняет счёт и не раскрывает минимум', () => {
  const g = setup(8),
    a = g.active!,
    money = a.budget;
  play(g, 'echo:0');
  const first = a.scout;
  expect(first?.i).toBe(0);
  play(g, 'echo:1');
  expect(a.scout).toEqual(first);
  expect(a.budget).toBe(money);
  expect(a.known).toHaveLength(0);
});
it('старый старт сохраняет прежнюю физику, новый старт включает новые условия', () => {
  const g = fresh();
  for (const s of ['practice:10', 'start']) play(g, s);
  g.steps[1] = 'start';
  const old = restore(encode(g));
  expect(old.active?.classic).toBe(true);
  expect(old.active?.rules.gap).toBe(0);
  play(old, 'start');
  expect(old.active?.rules.gap).toBe(6);
  expect(restore(encode(old))).toEqual(old);
});
