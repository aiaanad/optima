import { type Attempt, remaining } from '../state/expedition';
import { energy } from '../core/board';
import { order } from './orders';
export const contests: [string, number, number][] = [
  ['Остаток', 20, 23],
  ['Цена трассы', 170, 145],
  ['Ошибка', 0.24, 0.04],
  ['Нагрузка', -87, -95],
];
export function record(id: number, a: Attempt) {
  const [title, silver, gold] = contests[id - 16]!;
  const value =
    id === 16
      ? remaining(order(id), a)
      : id === 17
        ? a.aco!.bestCost
        : id === 18
          ? a.report!.error
          : energy(a.board!);
  const score = id === 16 ? value : -value;
  const beats = (t: number) => (id === 16 ? value >= t : value <= t);
  return {
    title,
    value,
    score,
    rank: beats(gold) ? 'Золото' : beats(silver) ? 'Серебро' : 'Бронза',
  };
}
