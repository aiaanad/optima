import { landscape } from '../assets/town';
import { contests, record } from '../campaign/records';
import { equipment, required } from '../content/tools';
import { order, towns } from '../campaign/orders';
import { type Game, done } from '../state/game';
import { energy } from '../core/board';
import { remaining } from '../state/expedition';
import { board, map } from './field';
import { btn, line, num, pad } from './helpers';
export function tools(g: Game) {
  return `<h2>Верстак · ${g.credits} кр. / ${g.xp} XP</h2><div class="branches">${[
    'Разведка',
    'Вода',
    'Сборка',
  ]
    .map(
      (l, k) =>
        `<div><h3>${l}</h3>${equipment
          .slice(3 * k, 3 * k + 3)
          .map(([name, cost, desc], j) => {
            const id = 3 * k + j,
              owned = g.kit.includes(id),
              locked = j > 0 && !g.kit.includes(id - 1);
            return `<section><b>${name}</b><p>${desc}</p>${btn('buy:' + id, owned ? 'Установлено' : locked ? 'Нужна предыдущая' : g.xp < required(id) ? required(id) + ' XP' : cost + ' кр.', '', owned || locked || g.xp < required(id) || g.credits < cost)}</section>`;
          })
          .join('')}</div>`,
    )
    .join('')}</div>`;
}
export function archive(g: Game) {
  const n = Number(g.panel.split(':')[1]),
    a = g.builds[n];
  if (a)
    return `<h2>${order(n).name}</h2><p>${order(n).result}</p><div class="result live"><div>${map(a, true)}${board(a, true)}</div></div>${line('Нагрузка / экономия', energy(a.board!) + ' / ' + num(remaining(order(n), a)))}${btn('select:' + n, 'Повторить')} ${btn('atlas', 'К карте')}`;
  return `<h2>Карта поселений</h2>${towns
    .map(
      (town, i) =>
        `<h3>${town} · ${g.builds[(i + 1) * 5] ? 'вода подана' : 'ждёт воду'}</h3>${done(g)
          .filter((id) => id > 5 * i && id <= 5 * i + 5)
          .map((id) => btn('archive:' + id, pad(id) + ' ' + order(id).name))
          .join('')}`,
    )
    .join('')}<p>Выберите завершённый заказ, чтобы осмотреть террасу.</p>`;
}

export function finale(g: Game) {
  const ids = done(g).filter((i) => i <= 15);
  const sum = (f: (i: number) => number) => num(ids.reduce((s, i) => s + f(i), 0));
  return `<div class="final"><small>КАЛИБРОВКА ЗАВЕРШЕНА · v3.0</small><h2>Пробуждение Тетис-7</h2>
 <div class="towns">${towns.map((t, i) => `<div class="result live"><h3>${t}</h3>${landscape(i)}<div>${map(g.builds[(i + 1) * 5]!, true)}${board(g.builds[(i + 1) * 5]!, true)}</div></div>`).join('')}</div>
 <section>${line('Террасы / пробы', ids.length + ' / ' + ids.reduce((s, i) => s + g.builds[i]!.known.length, 0))}
 ${line('Затраты / экономия', sum((i) => order(i).budget - remaining(order(i), g.builds[i]!)) + ' / ' + sum((i) => remaining(order(i), g.builds[i]!)))}
 ${line(
   'Снижение нагрузки',
   sum((i) => g.builds[i]!.board!.start - energy(g.builds[i]!.board!)),
 )}
 <p><b>ОПТИМА</b> Теперь я проверяю карту по грунту. Когда провести следующую сверку?</p>
 ${btn('atlas', 'Архив и повторы', 'primary')} ${btn('enter', 'В лавку')} ${btn('reset', 'Новая игра')}</section></div>`;
}

export function trials(g: Game) {
  return `<h2>Инженерные испытания</h2><p>Базовое оборудование. За успешную сдачу — бронза. Серебро и золото зависят от результата.</p>${contests
    .map(([title, silver, gold], i) => {
      const id = 16 + i,
        b = g.builds[id],
        r = b ? record(id, b) : null;
      return `<section>${btn('select:' + id, order(id).name)} ${r ? r.rank + ' · ' + num(r.value) : 'Нет рекорда'} ${line(title, (id === 16 ? '≥ ' : '≤ ') + silver + ' / ' + gold)}</section>`;
    })
    .join('')}`;
}
