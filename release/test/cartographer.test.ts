import { expect, it } from 'vitest';
import { order } from '../src/campaign/orders';
import { fresh, play } from '../src/state/game';
import { act, begin } from '../src/state/expedition';
import { field, map } from '../src/ui/field';
import { encode, restore } from '../src/state/save';

const c = order(1);

it.each([
  [2, 3, 9],  // Сад под солью, 25–95 м
  [6, 3, 9],  // Каньон, 20–95 м
  [11, 2, 9], // Разлом, 15–95 м
])('границы зоны в заказе %i совпадают с колонками карты', (id, first, end) => {
  const a = begin(order(id), []);
  const html = map(a);
  expect(html.match(/class="zone-band"[^>]+/)?.[0]).toContain(`grid-column:${first}/${end}`);
  expect(html.match(/in-zone/g)).toHaveLength((end - first) * 8);
  expect(map(a, true)).not.toContain('zone-band');
});

it.each([
  [27, [18, 19, 20, 26, 27, 28, 34, 35, 36]],
  [0, [0, 1, 8, 9]],
  [23, [14, 15, 22, 23, 30, 31]],
] as const)('зонд в клетке %i показывает всю окрестность без перехода через край', (n, expected) => {
  const a = begin(c, []);
  act(c, a, 'probe', n);
  const open = a.base.flatMap((b, i) => b.probed && i !== a.source ? [i] : []);
  expect(open).toEqual(expected);
  expect(a.probes).toBe(3);
  expect(a.selected).toEqual([]);
  expect(map(a).match(/aria-label="[^"]*не исследовано"/g)).toHaveLength(63 - expected.length);
  const balance = a.budget;
  act(c, a, 'probe', n);
  expect(a.budget).toBe(balance);
  expect(a.probes).toBe(3);
});

it('выбор площадки и маяков остаётся на карте, режим отделён от запуска волны', () => {
  const g = fresh();
  play(g, 'start');
  const a = g.active!;
  for (const name of ['Зонд', 'Отбор', 'Площадка', 'Маяк пути']) expect(field(g)).toContain(name);
  for (const cmd of ['probe:12', 'tool:1', 'mark:13', 'narrow']) play(g, cmd);
  expect(a.active).toHaveLength(4);
  expect(field(g)).toContain('data-do="pad:3"');
  play(g, 'pad:0');
  expect(a.pad).toBeNull();
  play(g, 'pad:3');
  expect(a.pad).not.toBeNull();
  expect(field(g)).toContain('P★');
  expect(field(g)).toContain('data-do="beacon:8"');
  const cost = a.aco!.pipeSurcharge;
  expect(cost).toBeGreaterThan(0);
  play(g, 'beacon:8');
  expect(a.aco!.beacons).toHaveLength(1);
  expect(map(a)).toContain('маяк');
  play(g, 'beacon:8');
  expect(a.aco!.beacons).toHaveLength(0);
  play(g, 'beacon:8');
  play(g, 'mode:1');
  expect(a.waves).toBe(c.waves);
  expect(a.aco!.mode).toBe('explore');
  expect(restore(encode(g))).toEqual(g);
  play(g, 'wave:1');
  expect(a.aco!.pipeSurcharge).toBe(0);
  expect(a.waves).toBe(c.waves - 1);
  play(g, 'returnMap');
  expect(restore(encode(g))).toEqual(g);
});

it('повторное разделение оставляет только отмеченные четверти, не склеивая их', () => {
  const g = fresh();
  play(g, 'start');
  const a = g.active!;
  for (const cmd of ['probe:13', 'tool:1', 'mark:13', 'narrow', 'tool:1', 'mark:3', 'narrow'])
    play(g, cmd);
  expect(a.depth).toBe(2);
  expect(a.active).toHaveLength(4);
  expect(a.active.every(b => b.id.startsWith(a.base[13]!.id + '_3_'))).toBe(true);
  play(g, 'pad:0');
  expect(a.pad).toEqual(a.active[0]);
});

it('каждый повторный зонд расширяет обзор только там, где есть новые клетки', () => {
  const a = begin(c, []);
  act(c, a, 'probe', 13);
  expect(a.base[12]?.probed).toBe(true);
  expect(a.base[11]?.probed).toBe(false);
  act(c, a, 'probe', 12);
  expect(a.base[11]?.probed).toBe(true);
  expect(a.probes).toBe(2);
  act(c, a, 'probe', 12);
  expect(a.probes).toBe(2);
  const echo = begin(c, [0]);
  act(c, echo, 'probe', 27);
  expect(echo.base.filter(b => b.probed)).toHaveLength(14);
  expect(echo.probes).toBe(6);
});

it('сохранения v1 восстанавливают старое выделение, а новые действия используют полный обзор', () => {
  const data = JSON.stringify(['start', 'probe:13', 'narrow', 'pad:3', 'beacon:8', 'wave:1']);
  let hash = 5381;
  for (const x of data) hash = Math.imul(hash, 33) ^ x.charCodeAt(0);
  const g = restore(JSON.stringify({ v: 1, data, hash }));
  expect(g.active?.stage).toBe('pipe');
  expect(g.active?.aco?.pipeSurcharge).toBe(0);
  expect(g.active?.base[12]?.probed).toBe(false);
  play(g, 'returnMap');
  play(g, 'tool:0');
  play(g, 'probe:13');
  expect(g.active?.base[12]?.probed).toBe(true);
  expect(restore(encode(g))).toEqual(g);
});
