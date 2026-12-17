import { expect, it } from 'vitest';
import { orders, order } from '../src/campaign/orders';
import { terrain } from '../src/core/route';
import { act, begin, drillOffer, remaining } from '../src/state/expedition';
import { fresh, play } from '../src/state/game';
import { encode, restore } from '../src/state/save';
import { map } from '../src/ui/field';
import { probeCell } from '../../prototype/src/core/terrain';
import { routes } from './routes';

it('до зонда карта скрывает ил и скалы во всех заказах, включая подписи и доступность', () => {
  for (const c of orders) {
    const a = begin(c, []);
    const html = map(a);
    expect(html).not.toMatch(/disabled|сплошная скала|≈|▲/);
    expect(a.base.filter((b) => b.probed)).toHaveLength(1);
    expect(html.match(/aria-label="[^"]*не исследовано"/g)).toHaveLength(63);
    for (const b of a.base.filter((b) => !b.probed)) {
      expect(b).toMatchObject({
        rock: false, subRock: false, drag: null, hazardCount: null, suitability: null,
        maxSuitability: null,
      });
    }
  }
});

it('за скалу платим однажды, соседний эхо-щуп ничего не ломает, журнал сохраняет разведку', () => {
  const c = order(1);
  const { base, truth, g } = terrain(c);
  const opened = base.map((b, i) => probeCell(base, truth, b.id, g)[i]!);
  const rock = opened.findIndex((b) => b.rock);
  const mud = opened.findIndex((b) => !b.rock && (b.drag ?? 1) > 1.5);
  expect(rock).toBeGreaterThanOrEqual(0);
  expect(mud).toBeGreaterThanOrEqual(0);
  const game = fresh();
  play(game, 'start');
  const a = game.active!;
  play(game, 'probe:' + rock);
  expect(a.budget).toBe(c.budget - 3);
  expect(a.notice).toContain('Ремонт');
  expect(a.selected).toEqual([]);
  expect(map(a)).toContain('сплошная скала');
  play(game, 'probe:' + rock);
  expect(a.budget).toBe(c.budget - 3);
  expect(a.probes).toBe(3);
  play(game, 'probe:' + mud);
  expect(map(a)).toContain('≈');
  expect(map(a)).toContain('!' + opened[mud]!.hazardCount);
  expect(restore(encode(game))).toEqual(game);
  const echo = begin(c, [0]);
  const neighbor = opened.findIndex((b, i) => !b.rock && i !== echo.source &&
    Math.abs(i % 8 - rock % 8) + Math.abs(Math.floor(i / 8) - Math.floor(rock / 8)) === 1);
  expect(neighbor).toBeGreaterThanOrEqual(0);
  act(c, echo, 'probe', neighbor);
  expect(echo.base[rock]).toMatchObject({ probed: true, rock: true });
  expect(echo.budget).toBe(c.budget);
  act(c, echo, 'probe', rock);
  expect(echo.probes).toBe(6);
  expect(echo.budget).toBe(c.budget);
});

it('геолог списывает показанную цену один раз, запрещённые точки не расходуют лимит', () => {
  const c = order(1);
  const g = fresh();
  for (const cmd of routes[0]!) {
    if (cmd.startsWith('drill:')) break;
    play(g, cmd);
  }
  const a = g.active!;
  const before = remaining(c, a);
  const s = (a.kept[0]!.x0 + a.kept[0]!.x1) / 2;
  const offer = drillOffer(c, a, s);
  expect(offer.error).toBe('');
  for (const x of [s, s, -1, NaN]) act(c, a, 'drill', x);
  expect(a.known).toHaveLength(3);
  expect(before - remaining(c, a)).toBeCloseTo(offer.cost);
  a.budget = 0;
  act(c, a, 'drill', s + 0.1);
  expect(a.notice).toContain('Нет средств');
  expect(a.known).toHaveLength(3);
});

it('ил на маршруте согласован с доплатой и не раскрывает остальную карту', () => {
  const g = fresh();
  for (const cmd of routes[0]!.slice(0, routes[0]!.indexOf('beacon:8'))) play(g, cmd);
  const a = g.active!;
  const surveyed = structuredClone(a.base);
  expect(a.routeSilt.length).toBeGreaterThan(0);
  expect(map(a)).toContain('ил на трассе');
  expect(Math.min(28, 4 * a.routeSilt.length)).toBe(a.aco!.pipeSurcharge);
  play(g, 'beacon:8');
  play(g, 'wave:1');
  expect(a.routeSilt).toHaveLength(0);
  play(g, 'returnMap');
  expect(a.base).toEqual(surveyed);
  expect(map(a)).not.toContain('ил на трассе');
});

it('платная проба и ремонт суммируются, при нехватке средств клетка остаётся закрытой', () => {
  const c = order(1), a = begin(c, []);
  const { truth } = terrain(c);
  const rock = a.base.findIndex((b, i) => probeCell(a.base, truth, b.id, a.g)[i]!.rock);
  a.probes = 0;
  a.budget = 1;
  act(c, a, 'probe', rock);
  expect(a.base[rock]?.probed).toBe(false);
  expect(a.budget).toBe(1);
  a.budget = 6;
  act(c, a, 'probe', rock);
  expect(a.budget).toBe(1);
  expect(a.base[rock]?.rock).toBe(true);
});

it('все 19 сценариев можно сдать после поломки зонда без покупок', () => {
  for (const c of orders) {
    const a = begin(c, []);
    const { truth } = terrain(c);
    const rock = a.base.findIndex((b, i) => probeCell(a.base, truth, b.id, a.g)[i]!.rock);
    expect(rock, c.name).toBeGreaterThanOrEqual(0);
    act(c, a, 'probe', rock);
    expect(a.budget).toBe(c.budget - 3);
    const commands = [...routes[c.id - 1]!];
    // После ремонта в «Хрупких корнях» нужно ещё пять попыток до охлаждения.
    if (c.id === 4) commands.splice(commands.indexOf('heat:0'), 0, 'cycle');
    for (const cmd of commands) {
      const [action, value] = cmd.split(':');
      act(c, a, action!, Number(value ?? 0));
    }
    expect(a.report?.checks, c.name).toEqual([true, true, true, true]);
  }
});
