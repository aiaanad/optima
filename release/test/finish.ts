import type { Attempt } from '../src/state/expedition';
import type { Contract } from '../src/campaign/types';
import { cycle, energy, at, shift, lock, slots, type Board } from '../src/core/board';
import { supported } from '../src/core/criteria';
// Uses only the visible board. Prefer a working layout with a safety margin.
export function finish(a: Attempt, c: Contract) {
  let b = a.board!;
  const prefix: string[] = [];
  const score = (v: Board) =>
    energy(v) +
    (a.rules.anchor && !supported(v) && !v.modules.some((m) => supported(lock(v, at(m)))) ? 35 : 0);
  let best = Infinity,
    result: string[] = [];
  function consider(v: Board, steps: string[]) {
    if (a.rules.anchor && !supported(v)) {
      for (const m of v.modules) {
        const locked = lock(v, at(m));
        if (supported(locked)) {
          v = locked;
          steps = [...steps, 'lock:' + at(m)];
          break;
        }
      }
    }
    if (score(v) >= best || (a.rules.anchor && !supported(v))) return;
    best = energy(v);
    let t = v.temp;
    const cool: string[] = [];
    while (t > 8) {
      t = Math.round(t * 70) / 100;
      cool.push('heat:0');
    }
    result = [...prefix, ...steps, ...cool, 'submit'];
  }
  for (let i = 0; i < c.cycles; i++) {
    b = cycle(b, c.seed, c.cycles);
    prefix.push('cycle');
    let v = b;
    const steps: string[] = [];
    consider(v, steps);
    if (best <= c.target - 1.06) return result;
    for (let j = 0; j < 3; j++) {
      let next = v,
        action: string[] = [];
      for (const m of v.modules)
        for (const to of slots) {
          const w = shift(v, at(m), to);
          if (w === v) continue;
          if (score(w) < score(next)) {
            next = w;
            action = ['move:-1', 'move:' + at(m), 'move:' + to];
          }
        }
      if (!action.length) break;
      steps.push(...action);
      v = next;
      consider(v, steps);
      if (best <= c.target - 1.06) return result;
    }
  }
  return result;
}
