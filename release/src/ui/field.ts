import {
  lesson,
  advice,
  attempts,
  breakdown,
  consoleBar,
  diagnostics,
  ruler,
  trend,
} from './telemetry';
import { terms, supported, supportText, uncertainty } from '../core/criteria';
import { icon } from '../assets/town';
import { record } from '../campaign/records';
import type { Contract } from '../campaign/types';
import { type Attempt, remaining, best, limit } from '../state/expedition';
import { price, quote, forecasts } from '../core/profile';
import { at, energy, slots } from '../core/board';
import { MODULE_CATALOG } from '../../../prototype/src/core/annealing';
import { btn, line, num, percent } from './helpers';
import type { Game } from '../state/game';
import { current } from '../state/game';
import { story } from '../content/story';

import { cartographer, estimateScreen, map } from './cartographer';
export { map } from './cartographer';

export function chart(a: Attempt, zoom = -1) {
  const p = a.report,
    pts = p?.curve ?? a.known,
    fs = forecasts(a.known, a.kept);
  const previous =
    !p && a.known.length > 2 * a.kept.length ? forecasts(a.known.slice(0, -1), a.kept) : [];
  const focus = a.kept[zoom];
  const lo = focus?.x0 ?? (p ? 0 : Math.min(...a.kept.map((i) => i.x0))),
    hi = focus?.x1 ?? (p ? p.curve.at(-1)!.s : Math.max(...a.kept.map((i) => i.x1)));
  const top = Math.max(...pts.map((x) => x.f)) + 3,
    bottom = Math.min(0, ...fs.map((t) => t.R));
  const X = (x: number) => 42 + (580 * (x - lo)) / (hi - lo),
    Y = (y: number) => 300 - (270 * (y - bottom)) / (top - bottom);
  return `<svg class="plot" viewBox="0 0 666 350" data-lo="${lo}" data-hi="${hi}">
 <defs><clipPath id="windowPlot"><rect x="36" width="592" height="308"/></clipPath></defs><g clip-path="url(#windowPlot)"> ${a.initial.map((v) => `<rect x="${X(v.x0)}" y="12" width="${X(v.x1) - X(v.x0)}" height="288" fill="${a.kept.includes(v) ? '#203333' : '#392724'}"/>`).join('')}
 </g>${[0, 1, 2, 3, 4].map((i) => `<path d="M42 ${30 + i * 67.5}h580" stroke="#516060"/><text x="5" y="${35 + i * 67.5}">${Math.round(top - (i * (top - bottom)) / 4)}</text><text x="${42 + 145 * i}" y="327" text-anchor="middle">${num(lo + ((hi - lo) * i) / 4)}</text>`).join('')}
 <g clip-path="url(#windowPlot)">${previous.map((v) => `<polyline class="prior" points="${X(v.a)},${Y(v.fa)} ${X(v.xStar)},${Y(v.R)} ${X(v.b)},${Y(v.fb)}"/>`).join('')}
 ${fs.map((t) => `<polyline class="forecast" points="${X(t.a)},${Y(t.fa)} ${X(t.xStar)},${Y(t.R)} ${X(t.b)},${Y(t.fb)}"/>`).join('')}
 ${p ? `<polyline class="true" points="${p.curve.map((v) => X(v.s) + ',' + Y(v.f)).join(' ')}"/>` : ''}
 ${!p ? fs.map((v) => `<circle cx="${X(v.xStar)}" cy="${Y(v.R)}" r="3" fill="#ffc16b"/>`).join('') : p.minima.map((s) => `<path d="M${X(s)} 12V300" stroke="#fff1cd" stroke-dasharray="4 4"/>`).join('')}
 <circle cx="${X(best(a).s)}" cy="${Y(best(a).f)}" r="9" fill="none" stroke="#ffd488" stroke-width="2"/>
 <g class="cursor" visibility="hidden"><path d="M0 12V300" stroke="#fff"/><text y="28"></text></g>
 ${a.known.map((t) => `<circle cx="${X(t.s)}" cy="${Y(t.f)}" r="5" fill="#4fd8c8"><title>${num(t.s)} м · ${num(t.f)}</title></circle>`).join('')}</g></svg>`;
}
function geo(c: Contract, a: Attempt) {
  const fs = forecasts(a.known, a.kept),
    t = fs[0],
    x = best(a);
  const q = t ? quote(c, a.kept, a.known, a.kit, t.xStar) : null;
  let available = remaining(c, a),
    count = 0;
  for (let i = a.known.length + 1; i <= c.holes + Number(a.scan); i++) {
    const cost = price(c, a.kept, i, a.kit, false, true);
    if (available < cost) break;
    available = Math.round((available - cost) * 100) / 100;
    count++;
  }
  return [
    `<div><h3>Стоимость опоры / расстояние, м</h3><div class="scope">${chart(a)}</div>${ruler(a)}<p>Кольцо · лучшая опора &nbsp; Бирюзовый · пробы &nbsp; Янтарный · нижняя оценка${a.known.length > 2 * a.kept.length ? ' · Серый пунктир · до пробы' : ''}</p><div class="drill-preview"></div></div>`,
    `<h2>Геолог</h2>${a.rules.gap ? line('Разрыв / предел', num(uncertainty(a)) + '% / ' + a.rules.gap + '% ' + (uncertainty(a) <= a.rules.gap ? '✓' : '· уточните')) : ''}${line('Пробы', a.known.length + ' / ' + (c.holes + Number(a.scan))) + line('Лучшая опора', num(x.s) + ' м · ' + num(x.f)) + line('Допуск', percent(c.tolerance))}
 ${line('Нижняя оценка / разрыв', t ? num(t.R) + ' / ' + num(x.f - t.R) : '—')}
 <details><summary>История измерений</summary>${a.known.map((v, i) => line(i + 1 + ' · ' + num(v.s) + ' м', num(v.f))).join('')}</details>
 <p>${(a.rules.gap ? uncertainty(a) <= a.rules.gap : !t || x.f - t.R <= x.f * c.tolerance) ? 'Поиск завершён в оставленных участках. Склон и точность проверим при сдаче.' : 'Наведите курсор на график, чтобы увидеть цену. Щелчок сразу оплачивает пробу.'}</p>
 ${line('Точных шагов без расхода резерва', q ? count : '—')}
 ${line('Проба / точный шаг', num(quote(c, a.kept, a.known, a.kit, -1).cost) + ' / ' + (q ? num(q.cost) : '—'))}
 <div>${btn('zoom:-1', 'Весь график')}${a.kept.map((v, i) => btn('zoom:' + i, '№ ' + (a.initial.indexOf(v) + 1))).join('')}</div>
 <details><summary>Бурение по вершинам · оплата сразу</summary><div class="choices">${fs
   .slice(0, 6)
   .sort((a, b) => a.a - b.a)
   .map((v) => btn('drill:' + v.xStar, num(v.xStar) + ' м · ' + num(v.R)))
   .join('')}</div>
 </details>${a.kit.includes(2) && !a.scan ? a.kept.map((d, i) => btn('scan:' + (d.x0 + d.x1) / 2, 'Скан ' + (i + 1))).join('') : ''}
 <p>${a.rules.gap && uncertainty(a) > a.rules.gap ? '<strong>Разрыв выше предела. Проверка опоры не пройдёт.</strong>' : ''} Сборка завершит бурение. ${btn('board', 'Собрать террасу', 'primary')}</p>`,
    'Бурите у нижней вершины пилы. Самый точный шаг дешевле на 20%.',
  ];
}
export function board(a: Attempt, wet = false) {
  const b = a.board!;
  return `<div class="board ${wet ? 'wet' : ''}">${slots
    .map((i) => {
      const m = b.modules.find((m) => at(m) === i),
        input = b.inputs.includes(i),
        rock = b.rocks.includes(i);
      return btn(
        (a.moving === -2 ? 'lock:' : 'move:') + i,
        m
          ? icon(m.type) + MODULE_CATALOG[m.type].short + (m.locked ? '<small>LOCK</small>' : '')
          : input
            ? '→'
            : rock
              ? '▲'
              : '·',
        rock ? 'rock' : input ? 'source' : m ? m.type + (m.locked ? ' sel' : '') : '',
        wet || rock || input || (a.moving === -2 ? !m : !!m?.locked || (!m && a.moving === -1)),
        m
          ? 'style="--delay:' +
              i * 0.035 +
              's" data-id="' +
              m.id +
              '" data-slot="' +
              i +
              '" title="' +
              (i + 1) +
              ' · ' +
              MODULE_CATALOG[m.type].title +
              ' · ' +
              MODULE_CATALOG[m.type].hint +
              '"'
          : '',
      );
    })
    .join('')}</div>`;
}
function assembly(c: Contract, a: Attempt) {
  const b = a.board!;
  return [
    `<div class="layout"><p>Ветер → · стрелка в клетке обозначает ввод воды</p>${board(a)}<p class="inspect">Выберите модуль для LOCK. Наведите для разбора связей.</p></div>`,
    `<h2>Архитектор</h2><small>Печь и шаги · лимит LOCK ${b.context.preheatBonus ? 2 : 1}</small>${b.rocks.length ? '<small>▲ базальт · нельзя занять</small>' : ''}
 ${line('Нагрузка / цель', energy(b) + ' / ' + c.target) + line('Температура', b.temp + '° / ≤ 8°') + line('Циклы', b.cycles + ' / ' + limit(c, a))}
 ${a.rules.anchor ? '<p class="terms">' + (supported(b) ? '✓ Опора ГР устойчива. ' : 'Требуется опора ГР. ') + supportText + '</p>' : ''}
 ${a.classic ? '' : btn('move:-1', a.moving === -2 ? 'Термоперенос · 1 нагрев' : a.moving === -1 ? 'Выберите модуль · отменить' : 'Из № ' + (a.moving + 1) + ' · выберите место или отмените', a.moving === -2 ? '' : 'sel', !b.heats || !!b.partial || !b.cycles)}
 ${a.classic ? '' : '<small> После цикла можно перенести или обменять свободные модули. Температура ×1,7.</small>'}
 ${trend(b, c)}${breakdown(b)}
 <p>ОП у ввода → или рядом с ГР даёт −14. ВТ защищает ГР. СЛ затеняет ГР (+12). НК усиливает СЛ.</p>
 ${btn('heat:1', 'Нагреть · ' + b.heats, '', !b.heats)} ${btn('heat:0', 'Остудить')}
 ${btn('single', 'Шаг ' + (b.partial ?? 0) + '/5', '', b.cycles >= limit(c, a))}${btn('auto', 'Авто', '', b.cycles >= limit(c, a))}
 ${btn('cycle', b.partial ? 'Завершить цикл' : 'Цикл ×5', energy(b) > c.target ? 'primary' : '', b.cycles >= limit(c, a))}
 <small>✓ принято · × отклонено · положительное изменение повышает нагрузку</small><pre>${b.log.join('\n')}</pre>${btn('submit', 'На проверку', (!a.rules.anchor || supported(b)) && energy(b) <= c.target && b.temp <= 8 ? 'primary' : '', !b.cycles || !!b.partial)}`,
    !b.cycles
      ? b.partial
        ? 'Завершите пять шагов цикла.'
        : 'Запустите цикл. Модули перемещает отжиг.'
      : energy(b) <= c.target
        ? b.temp <= 8
          ? a.rules.anchor && !supported(b)
            ? supportText
            : 'Можно сдавать. Проверим текущую раскладку.'
          : 'Остудите схему до 8° или ниже. Сдаётся текущая раскладка.'
        : 'LOCK по клику сохраняет модуль. Если застряли, нагрейте и запустите цикл.',
  ];
}
function result(g: Game, c: Contract, a: Attempt) {
  const r = a.report!,
    s = story[g.id - 1]!;
  return [
    `<div class="result ${r.pass ? 'live' : ''}"><div>${map(a, true)}${board(a, true)}</div>${chart(a)}<small>Пунктир по вертикали · минимумы, кольцо · опора</small></div>`,
    `<h2>${r.pass ? 'Вода пошла!' : 'Заказ не принят'}</h2><p>${c.client} · ${g.practice ? 'Полигон № ' + g.practice : r.pass ? s[2] : s[3]}</p>
 ${diagnostics(a, c)}
 ${line('Эталон', r.minima.map(num).join(' / ') + ' м') + line('Ошибка', r.error) + line('Нагрузка', energy(a.board!))}
 <p>${r.pass ? (g.practice ? 'Учебная попытка · без выплаты' : c.id > 15 ? record(c.id, a).rank + ' · ' + num(record(c.id, a).value) : c.result + ' +' + g.earned + ' кр.') : 'Бирюзовая кривая показывает истинную стоимость.'}</p>
 ${g.earned ? line('База / экономия', '85 + ' + (g.earned - 85)) : ''}${attempts(g, g.practice ? -g.practice : g.id)}${!r.pass && a.kit.includes(7) && !a.retry ? btn('retry:1', 'К опоре') + btn('retry:0', 'К схеме') : ''}
 ${btn('back', 'Вернуться', 'primary')}`,
    'Итог по всем исходным участкам, включая исключённые.',
  ];
}
export function field(g: Game) {
  const a = g.active!,
    c = current(g);
  const [visual, actions, hint] =
    a.stage === 'map' || a.stage === 'pipe'
      ? a.estimating
        ? estimateScreen(c, a)
        : cartographer(a)
      : a.stage === 'geo'
        ? geo(c, a)
        : a.stage === 'board'
          ? assembly(c, a)
          : result(g, c, a);
  return `<div class="terminal" data-stage="${a.estimating ? 'estimate' : a.stage}"><header><b>ТЕТИС-7 · ${c.name}</b>Остаток ${num(a.budget)} · монтаж ${c.mount} · ил ${a.aco?.pipeSurcharge ?? 0} <strong>Свободно ${num(remaining(c, a))}</strong>${btn('project', 'Проект · ' + g.credits + ' кр.')}${btn('help', '?')}${btn('restart', 'Заново')}</header><main><article>${visual}</article><aside>${actions}${a.estimating && !a.classic ? terms(c.id) : ''}${a.report ? '' : lesson(c, a, g)}</aside></main>${consoleBar(g, a, c, advice(g, a, c, hint!))}</div>`;
}
