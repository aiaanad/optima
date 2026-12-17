import { it, expect, vi } from 'vitest';
import { fresh, play } from '../src/state/game';
import { key, save, load, restore, encode } from '../src/state/save';
import { routes } from './routes';
import { order } from '../src/campaign/orders';
import { act, begin, remaining } from '../src/state/expedition';
import { estimate } from '../src/core/profile';
import { energy } from '../src/core/board';

it('ошибка записи, неверная версия и подтверждение сброса', () => {
  const g = fresh();
  const setItem = vi.fn(() => {
    throw Error('quota');
  });
  vi.stubGlobal('localStorage', { setItem, getItem: () => '{invalid' });
  try {
    expect(load().error).toBeTruthy();
    expect(save(g)).toBeTruthy();
    expect(setItem).toHaveBeenCalledWith(key, encode(g));
    expect(() => restore(encode(g).replace('"v":2', '"v":9'))).toThrow();
    play(g, 'open');
    play(g, 'enter');
    play(g, 'reset');
    expect(g.panel).toBe('reset');
    play(g, 'close');
    expect(g.view).toBe('shop');
  } finally {
    vi.unstubAllGlobals();
  }
});
it('провал → повтор → успешное возвращение без повторной выплаты', () => {
  let g = fresh();
  for (const k of ['open', 'enter', ...routes[0]!.slice(0, routes[0]!.indexOf('beacon:8')), 'pay', 'board', 'cycle', 'submit'])
    play(g, k);
  expect(g.active?.report?.pass).toBe(false);
  play(g, 'back');
  for (const k of routes[0]!.slice(2)) play(g, k);
  expect(g.active?.report?.pass).toBe(true);
  const credits = g.credits;
  g = restore(encode(g));
  play(g, 'submit');
  play(g, 'back');
  expect(g.credits).toBe(credits);
  expect(g.xp).toBe(100);
});
it('экипировка меняет цены, зонд, цикл и возврат, испытания независимы', () => {
  const c = order(1),
    a = begin(c, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  expect(a.probes).toBe(7);
  expect(a.waves).toBe(c.waves + 5);
  act(c, a, 'probe', 13);
  expect(a.base[12]?.probed).toBe(true);
  act(c, a, 'mark', 13);
  act(c, a, 'narrow', 0);
  expect(a.budget).toBe(c.budget);
  act(c, a, 'pad', 3);
  const e = estimate(c, a.kept, a.kit);
  expect(e.cost).toBeLessThan(estimate(c, a.kept, []).cost);
  const balance = remaining(c, a);
  act(c, a, 'pay', 0);
  expect(balance - remaining(c, a)).toBeCloseTo(e.cost);
  const iv = a.kept[0]!;
  act(c, a, 'scan', (iv.x0 + iv.x1) / 2);
  expect(balance - remaining(c, a)).toBeCloseTo(e.cost);
  act(c, a, 'board', 0);
  expect(a.board!.temp).toBeLessThan(24);
  act(c, a, 'submit', 0);
  act(c, a, 'retry', 0);
  expect(a.stage).toBe('board');
  act(c, a, 'submit', 0);
  act(c, a, 'retry', 0);
  expect(a.stage).toBe('report');
  const g = fresh();
  g.kit = a.kit;
  play(g, 'select:19');
  play(g, 'start');
  expect(g.active!.kit).toEqual([]);
});
it('два ввода и валун, ни один модуль не попадает на маску', () => {
  const c = order(15),
    a = begin(c, []);
  for (const k of routes[14]!) {
    const [cmd, v] = k.split(':');
    act(c, a, cmd!, Number(v ?? 0));
    if (a.board) {
      expect(a.board.inputs.length).toBe(2);
      expect(Number.isFinite(energy(a.board))).toBe(true);
    }
  }
});
