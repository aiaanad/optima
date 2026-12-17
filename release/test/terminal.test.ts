import { it, expect } from 'vitest';
import { fresh, play, current } from '../src/state/game';
import { restore, encode } from '../src/state/save';
import { field } from '../src/ui/field';
import { shop } from '../src/ui/shop';
import { route } from '../src/core/route';
import { routes } from './routes';

it('пять шагов равны циклу, включая восстановление посередине', () => {
  const g = fresh();
  const route = routes[0]!;
  for (const k of route.slice(0, route.indexOf('cycle'))) play(g, k);
  const b = restore(encode(g));
  play(b, 'cycle');
  play(g, 'single');
  play(g, 'single');
  expect(g.active!.board!.partial).toBe(2);
  const resumed = restore(encode(g));
  for (let i = 0; i < 3; i++) play(resumed, 'single');
  expect(resumed.active!.board).toEqual(b.active!.board);
  expect(field(resumed)).toContain('Связки блоков');
});
it('все экраны, расходы и диагностика по 19 маршрутам', () => {
  for (const [i, commands] of routes.entries()) {
    const g = fresh();
    g.id = i + 1;
    const c = current(g);
    for (const k of commands) {
      play(g, k);
      if (g.active) expect(field(g)).not.toMatch(/NaN|undefined|Infinity/);
    }
    const a = g.active!;
    expect(a.ledger.reduce((s, v) => s + v.cost, 0)).toBeCloseTo(c.budget - a.budget);
    expect(a.report?.checks[1]).toBe(a.report!.gentle && a.report!.precise);
    expect(field(g)).toContain('Склон / предел');
  }
});
it('полигон не меняет кампанию', () => {
  const g = fresh();
  play(g, 'practice:31');
  expect(shop(g)).toContain('Полигон № 31');
  for (const k of routes[0]!) play(g, k);
  expect(g.active?.report?.pass).toBe(true);
  expect(g.builds).toEqual({});
  expect(g.xp).toBe(0);
  expect(restore(encode(g))).toEqual(g);
});
it('повтор волны не меняет попытку', () => {
  const g = fresh();
  const commands = routes[0]!;
  for (const k of commands.slice(0, commands.indexOf('estimate'))) play(g, k);
  const a = g.active!,
    replay = a.replay!,
    snapshot = JSON.stringify(a);
  for (let i = 1; i <= replay.count; i++) {
    const frame = route(current(g), a.active, a.source, a.pad!, replay.prev, replay.explore, i);
    if (i === replay.count) expect(frame.bestPathIds).toEqual(a.aco!.bestPathIds);
  }
  expect(JSON.stringify(a)).toBe(snapshot);
});
