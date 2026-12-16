import { record } from '../campaign/records';
import { equipment, required } from '../content/tools';
import { begin, act, type Attempt, remaining } from './expedition';
import { order, queue } from '../campaign/orders';
import { energy } from '../core/board';
export const fresh = () => ({
  id: 1,
  view: 'menu',
  panel: '',
  hint: true,
  engineering: false,
  credits: 120,
  xp: 0,
  kit: [] as number[],
  builds: {} as Record<number, Attempt>,
  active: null as Attempt | null,
  won: false,
  earned: 0,
  steps: [] as string[],
  stats: { failures: 0, completed: 0 },
});
export type Game = ReturnType<typeof fresh>;
export const done = (g: Game) => Object.keys(g.builds).map(Number);
export const level = (g: Game) => [5, 10, 15].filter((i) => g.builds[i]).length;
export function play(g: Game, action: string) {
  const [cmd = '', str = '0'] = action.split(':');
  const n = Number(str);
  if (!Number.isFinite(n)) throw Error('Некорректное действие');
  const c = order(g.id);
  g.steps.push(action);
  if (cmd === 'buy' && g.panel === 'tools' && equipment[n] && !g.kit.includes(n) && !g.active) {
    const price = equipment[n]![1];
    if (g.credits >= price && g.xp >= required(n) && (n % 3 === 0 || g.kit.includes(n - 1))) {
      g.kit.push(n);
      g.credits -= price;
    }
    return;
  }
  if (cmd === 'close') {
    g.panel = '';
    return;
  }
  if (cmd === 'hint') {
    g.hint = !g.hint;
    return;
  }
  if (cmd === 'eng') {
    g.engineering = !g.engineering;
    return;
  }
  if (['help', 'reset', 'restart', 'tools', 'atlas', 'trials'].includes(cmd)) {
    g.panel = cmd;
    return;
  }
  if (cmd === 'archive' && g.builds[n]) {
    g.panel = action;
    return;
  }
  if (cmd === 'open' && g.view === 'menu') {
    g.view = 'intro';
    return;
  }
  if (cmd === 'enter') {
    g.view = 'shop';
    g.panel = '';
    g.active = null;
    g.id = queue(done(g))[0] ?? 1;
    return;
  }
  if (cmd === 'select' && order(n) && (queue(done(g)).includes(n) || g.builds[n] || n > 15)) {
    g.id = n;
    g.panel = '';
    g.view = 'shop';
    g.active = null;
    return;
  }
  if (cmd === 'talk') {
    g.view = 'talk';
    return;
  }
  if (cmd === 'deal') {
    g.view = 'deal';
    return;
  }
  if (cmd === 'start') {
    g.active = begin(c, c.id > 15 ? [] : [...g.kit]);
    g.view = 'field';
    g.panel = '';
    g.earned = 0;
    return;
  }
  const a = g.active;
  if (!a) return;
  if (cmd === 'back' && a.report) {
    g.view = g.id === 15 && a.report.pass ? 'final' : 'return';
    g.won = a.report.pass;
    g.active = null;
    return;
  }
  const before = a.report;
  act(c, a, cmd, n);
  if (!before && a.report) {
    if (!a.report.pass) {
      g.stats.failures++;
      return;
    }
    g.stats.completed++;
    const prev = g.builds[g.id];
    if (!prev && g.id <= 15) {
      g.earned = 85 + Math.round(remaining(c, a) / 2);
      g.credits += g.earned;
      g.xp += 100;
    }
    if (
      !prev ||
      (g.id > 15
        ? record(g.id, a).score > record(g.id, prev).score
        : energy(a.board!) < energy(prev.board!))
    )
      g.builds[g.id] = a;
  }
}
