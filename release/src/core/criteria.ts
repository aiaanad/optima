import type { Board } from './board';
import { adjacent, at } from './board';
import { forecasts } from './profile';
import type { Attempt } from '../state/expedition';
export function requirements(id: number) {
  const gap = [0, 0, 0, 0, 0, 0, 4, 4, 6, 4, 6, 2.5, 5.5, 3, 4, 4][id] ?? 0;
  return { gap, anchor: id >= 9 && id <= 15 };
}
export function uncertainty(a: Pick<Attempt, 'known' | 'kept'>) {
  const f = forecasts(a.known, a.kept)[0];
  const best = Math.min(...a.known.map((p) => p.f));
  return f ? Math.max(0, (100 * (best - f.R)) / best) : 0;
}
// A greenhouse is stable with a secured service neighbour or redundant services.
export function supported(b: Board) {
  return b.modules.some((m) => {
    if (m.type !== 'GREENHOUSE') return false;
    const links = b.modules.filter(
      (v) => adjacent(at(v), at(m)) && ['DESALINATOR', 'STORAGE', 'WINDBREAK'].includes(v.type),
    );
    return links.some(
      (v) => v.type === 'DESALINATOR' && (v.locked || m.locked || links.length >= 2),
    );
  });
}
export const supportText =
  'Соседние ГР и ОП. Закрепите один из пары либо поставьте рядом с той же ГР ещё один ОП, НК или ВТ.';
export function terms(id: number) {
  const r = requirements(id);
  return r.gap
    ? '<p class="terms">Разрыв оценки ≤ ' +
        r.gap +
        '%.' +
        (r.anchor ? ' ' + supportText : '') +
        '</p>'
    : '';
}
