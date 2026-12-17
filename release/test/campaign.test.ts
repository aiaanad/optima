import { it, expect } from 'vitest';
import { routes } from './routes';
import { orders, queue } from '../src/campaign/orders';
import { fresh, play, done, level } from '../src/state/game';
import { restore, encode } from '../src/state/save';
import { forecasts } from '../src/core/profile';
import { field } from '../src/ui/field';
import { limit } from '../src/state/expedition';

it.each([false, true])('цепочка заказов, обратная очередь %s', (reverse) => {
  let g = fresh();
  play(g, 'open');
  play(g, 'enter');
  for (let i = 0; i < orders.length; i++) {
    const q = queue(done(g));
    const id = i >= 15 ? i + 1 : q[reverse ? q.length - 1 : 0]!;
    play(g, 'select:' + id);
    for (const s of routes[id - 1]!) {
      const a = g.active;
      if (a) {
        expect(a.report).toBeNull();
        if (a.stage === 'map' || a.stage === 'pipe') {
          const controls = field(g).split('<button ').slice(1).map(b => b.split('>')[0]!);
          expect(controls.some(b => b.includes('data-do="' + s + '"') && !b.includes('disabled')),
            'заказ ' + id + ', действие ' + s).toBe(true);
        }
        if (s === 'cycle') expect(a.board!.cycles).toBeLessThan(limit(orders[id - 1]!, a));
        if (s.startsWith('drill:'))
          expect(
            forecasts(a.known, a.kept)
              .slice(0, 6)
              .some((v) => 'drill:' + v.xStar === s),
          ).toBe(true);
        if (s.startsWith('beacon:')) expect(a.base[Number(s.split(':')[1])]!.rock).toBe(false);
      }
      play(g, s);
      if (id === 1) expect(restore(encode(g))).toEqual(g);
    }
    expect(g.active?.report?.checks, 'заказ ' + id).toEqual([true, true, true, true]);
    play(g, 'back');
    play(g, 'enter');
  }
  expect(level(g)).toBe(Math.min(3, Math.floor(orders.length / 5)));
  const { xp, credits } = g;
  play(g, 'select:1');
  for (const s of routes[0]!) play(g, s);
  expect(g.credits).toBe(credits);
  expect(g.xp).toBe(xp);
  expect(restore(encode(g))).toEqual(g);
});
it('покупки проверяют цепочку, повтор и цену', () => {
  const g = fresh();
  play(g, 'tools');
  for (const s of ['buy:1', 'buy:0', 'buy:0', 'buy:3']) play(g, s);
  expect(g.kit).toEqual([0]);
  expect(g.credits).toBe(30);
  expect(() => restore('bad')).toThrow();
  expect(() => restore(encode(g).replace('tools', 'reset'))).toThrow();
});
