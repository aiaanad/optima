import { landscape } from '../assets/town';
import { contests, record } from '../campaign/records';
import { equipment, required } from '../content/tools';
import { order, towns } from '../campaign/orders';
import { type Game, done } from '../state/game';
import { energy } from '../core/board';
import { remaining } from '../state/expedition';
import { attempts, budget, diagnostics, ruler } from './telemetry';
import { board, map, chart } from './field';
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
    return `<h2>${order(n).name}</h2><p>${order(n).result}</p><div class="result live"><div>${map(a, true)}${board(a, true)}</div></div>${line('Нагрузка / экономия', energy(a.board!) + ' / ' + num(remaining(order(n), a)))}${ruler(a)}${chart(a)}${diagnostics(a, order(n))}${attempts(g, n)}<details><summary>Смета</summary>${budget(a, order(n))}</details>${btn('select:' + n, 'Повторить')} ${btn('atlas', 'К карте')}`;
  return `<h2>Карта поселений</h2>${towns
    .map(
      (town, i) =>
        `<div class="settlement">${landscape(i, done(g).filter((id) => id > 5 * i && id <= 5 * i + 5).length)}</div><h3>${town} · ${g.builds[(i + 1) * 5] ? 'вода подана' : 'ждёт воду'}</h3>${done(
          g,
        )
          .filter((id) => id > 5 * i && id <= 5 * i + 5)
          .map((id) => btn('archive:' + id, pad(id) + ' ' + order(id).name))
          .join('')}`,
    )
    .join('')}<p>Выберите завершённый заказ, чтобы осмотреть террасу.</p>`;
}

function lastDesk() {
  return `<section class="last-desk"><svg viewBox="0 0 240 80" role="img" aria-label="Чистый лист на верстаке, рядом робот и росток" shape-rendering="crispEdges">
 <path fill="#482c25" d="M0 22H240V80H0z"/><path fill="#985933" d="M0 24H240V48H0zM0 50H240V75H0z"/>
 <path stroke="#b87741" stroke-width="2" d="M0 27h240M0 53h240M4 39h42m115 29h76"/>
 <path fill="#482c25" d="M72 21h97v55H72z"/><path fill="#fff1ce" d="M69 17h97v55H69z"/><path fill="#d2af77" d="M153 72l13-13h-13z"/>
 <path fill="#293641" d="M15 12h38v34H15zM9 19h50v17H9z"/><path fill="#99ad75" d="M18 15h32v27H18z"/><path fill="#10212a" d="M21 19h26v16H21z"/>
 <path fill="#64efe3" d="M25 23h4v8h-4zM39 23h4v8h-4z"/>
 <path fill="#462c2a" d="M195 38h28v23h-28z"/><path fill="#bc7147" d="M197 42h24v16h-24z"/>
 <path fill="#83d98a" d="M207 39V24h-8v-4h-5v-6h10v5h6v4h4v-9h7v-4h9v8h-5v5h-9v5h-5v11z"/>
 <path fill="#ffc066" d="M178 16h4v43h-4z"/><path fill="#302832" d="M178 59h4l-2 6z"/></svg>
 <p>Лира оставила на верстаке росток. ОПТИМА убрала старую карту в архив и положила перед вами чистый лист.</p></section>`;
}
export function finale(g: Game) {
  const ids = done(g).filter((i) => i <= 15);
  const sum = (f: (i: number) => number) => num(ids.reduce((s, i) => s + f(i), 0));
  return `<div class="final"><small>КАЛИБРОВКА ЗАВЕРШЕНА · v3.0</small><h2>Пробуждение Тетис-7</h2>
 <div class="towns">${towns.map((t, i) => `<div class="result live"><h3>${t}</h3>${landscape(i)}<div>${map(g.builds[(i + 1) * 5]!, true)}${board(g.builds[(i + 1) * 5]!, true)}</div></div>`).join('')}</div>
 ${lastDesk()}<section>${line('Террасы / пробы', ids.length + ' / ' + ids.reduce((s, i) => s + g.builds[i]!.known.length, 0))}
 ${line('Затраты / экономия', sum((i) => order(i).budget - remaining(order(i), g.builds[i]!)) + ' / ' + sum((i) => remaining(order(i), g.builds[i]!)))}
 ${line(
   'Снижение нагрузки',
   sum((i) => g.builds[i]!.board!.start - energy(g.builds[i]!.board!)),
 )}
 <p><b>ОПТИМА</b> Теперь я проверяю карту по грунту. Когда провести следующую сверку?</p>
 <details><summary>Все проекты · ${ids.length}</summary>${ids.map((id) => btn('archive:' + id, pad(id) + ' ' + order(id).name)).join('')}</details>${btn('atlas', 'Архив и повторы', 'primary')} ${btn('enter', 'В лавку')} ${btn('reset', 'Новая игра')}</section></div>`;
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
