import { icon } from '../assets/town';
import { record } from '../campaign/records';
import type { Contract } from '../campaign/types';
import { type Attempt, remaining, best, limit, clean, mapCost } from '../state/expedition';
import { estimate, quote, width, forecasts, money, L } from '../core/profile';
import { at, energy, slots } from '../core/board';
import { index, cellId } from '../core/route';
import { MODULE_CATALOG } from '../../../prototype/src/core/annealing';
import { btn, line, num, percent } from './helpers';
import type { Game } from '../state/game';
import { order } from '../campaign/orders';
import { story } from '../content/story';

const coord = (i: number) => 'ABCDEFGH'[i % 8] + String(1 + Math.floor(i / 8));
export function map(a: Attempt, wet = false) {
  const r = a.aco,
    pipe = !!r;
  const grid = a.base
    .map((b, i) => {
      const zone = a.zones.includes(i),
        source = i === a.source,
        beacon = r?.beacons.includes(b.id);
      const label = source
        ? 'S'
        : beacon
          ? 'М'
          : a.pad && i === index(a.pad.id)
            ? 'Р'
            : b.rock
              ? '▲'
              : zone
                ? wet
                  ? ''
                  : b.probed
                    ? b.suitability +
                      '–' +
                      b.maxSuitability +
                      (b.subRock ? ' ▲' : '') +
                      ' !' +
                      b.hazardCount
                    : '?'
                : (b.drag ?? 1) > 1.5
                  ? '≈'
                  : b.probed && b.suitability !== null
                    ? String(b.suitability)
                    : '';
      const cls = [
        zone ? 'zone' : '',
        a.selected.includes(i) ? 'picked' : '',
        source ? 'source' : '',
        b.rock ? 'rock' : '',
        beacon ? 'beacon' : '',
      ].join(' ');
      return btn(
        (pipe ? 'beacon:' : 'probe:') + i,
        label,
        cls,
        wet || b.rock || (!pipe && a.depth > 0),
        `aria-label="${coord(i)} ${label}"`,
      );
    })
    .join('');
  const pts = r?.bestPathPoints.map((p) => p.x + ',' + p.y).join(' ');
  return `<div class="map ${wet ? 'wet' : ''}">${grid}${r ? `<svg viewBox="0 0 100 100"><polyline points="${pts}" pathLength="100"/></svg>` : ''}</div>`;
}
function survey(c: Contract, a: Attempt) {
  const refined = a.depth > 0;
  const cells = a.selected
    .map(
      (id) =>
        `<div><h3>${coord(id)}</h3><div class="quad q${a.depth}">${a.active.map((x, i) => (index(x.id) !== id ? '' : btn('pad:' + i, x.rock ? '▲' : String(x.suitability) + (x.subRock ? '▲' : ''), clean(x, a.g) ? 'good' : '', x.rock))).join('')}</div></div>`,
    )
    .join('');
  return [
    map(a),
    `<h2>Картограф</h2><p>Зона заявки · ${a.zones.map(coord).join(' / ')}<br>Прочность ≥ ${a.g} · ▲ скала</p>${!refined ? line('Бесплатные зонды', a.probes) + line('Следующий зонд', a.probes ? 0 : 2) : `<div class="quads">${cells}</div>`}
 ${a.depth < 2 ? btn('narrow', 'Уточнить 2×2 · ' + mapCost(a) + ' кр.', a.selected.length && !refined ? 'primary' : '', !a.selected.length) : ''}${refined ? btn('resurvey', 'К карте') : ''}`,
    !refined
      ? a.selected.length === c.regions
        ? 'Уточните отмеченные участки. Скала может скрывать чистый карман.'
        : 'Зондируйте все области со знаком вопроса. Повторный клик снимает выбор.'
      : 'Выберите чистый квадрат с достаточной прочностью.',
  ];
}
function pipes(c: Contract, a: Attempt) {
  const r = a.aco!,
    e = estimate(c, a.kept, a.kit),
    all = estimate(c, a.initial, a.kit).cost;
  return [
    map(a),
    `<h2>Трассировщик</h2>
 ${a.sources.length > 1 ? a.sources.map((i) => btn('source:' + i, 'Исток ' + coord(i), i === a.source ? 'sel' : '')).join('') : ''}
 <p>≈ ил · S исток · Р площадка · М маяк ${r.beacons.length}/${a.kit.includes(3) ? 3 : 2} · волн ${a.waves}</p>
 ${btn('wave:1', 'Разведка', r.beacons.length && !a.explored ? 'primary' : '', !a.waves)} ${btn('wave:0', 'Фиксация', '', !a.waves)}
 ${line('Цена пути', num(r.bestCost)) + line('Ил · доплата', r.pipeSurcharge + ' кр.')}
 <h3>Тариф ×${c.salt} · смета · ${a.initial.length} уч.</h3>
 ${a.initial
   .map((x, i) => {
     const base =
       a.base[
         index(r.bestPathIds[Math.min(r.bestPathIds.length - 1, Math.round((x.x0 + x.x1) / 25))]!)
       ]!;
     const text =
       (base.probed ? 'G ' + base.suitability + ' · ' : '') +
       num(x.x0) +
       '–' +
       num(x.x1) +
       ' м · ' +
       num(width([x])) +
       ' м';
     return a.initial.length > 1
       ? btn(
           'keep:' + i,
           (a.kept.includes(x) ? '✓ ' : '+ ') + text,
           a.kept.includes(x) ? 'sel' : '',
         )
       : text;
   })
   .join(' ')}
 ${line('Все края / выбрано', num(all) + ' / ' + num(e.cost)) + line('Экономия / проба', num(money(all - e.cost)) + ' / ' + num(e.next)) + line('После оплаты', num(remaining(c, a) - e.cost))}
 ${btn('pay', 'Замерить края · ' + num(e.cost), 'primary', !a.kept.length || remaining(c, a) < e.cost)} ${btn('returnMap', 'К площадке')}`,
    !a.initial.length
      ? 'Нет участков. Измените маршрут.'
      : !r.beacons.length && !a.explored
        ? 'Поставьте маяк на чистом обходе по левому краю карты.'
        : !a.explored
          ? 'Пошлите разведку. Сравните доплату за вязкий ил.'
          : a.initial.length > 1
            ? 'Сняв участок, вы экономите, но рискуете потерять лучшую опору.'
            : 'Подтвердите смету. Замеры оплачиваются один раз.',
  ];
}
export function chart(a: Attempt) {
  const p = a.report,
    pts = p?.curve ?? a.known,
    fs = forecasts(a.known, a.kept);
  const lo = p ? 0 : Math.min(...a.kept.map((i) => i.x0)),
    hi = p ? p.curve.at(-1)!.s : Math.max(...a.kept.map((i) => i.x1));
  const top = Math.max(...pts.map((x) => x.f)) + 3,
    bottom = Math.min(0, ...fs.map((t) => t.R));
  const X = (x: number) => 42 + (580 * (x - lo)) / (hi - lo),
    Y = (y: number) => 300 - (270 * (y - bottom)) / (top - bottom);
  return `<svg class="plot" viewBox="0 0 666 350" data-lo="${lo}" data-hi="${hi}">
 ${a.initial.map((v) => `<rect x="${X(v.x0)}" y="12" width="${X(v.x1) - X(v.x0)}" height="288" fill="${a.kept.includes(v) ? '#203333' : '#392724'}"/>`).join('')}
 ${[0, 1, 2, 3, 4].map((i) => `<path d="M42 ${30 + i * 67.5}h580" stroke="#516060"/><text x="5" y="${35 + i * 67.5}">${Math.round(top - (i * (top - bottom)) / 4)}</text><text x="${42 + 145 * i}" y="327" text-anchor="middle">${num(lo + ((hi - lo) * i) / 4)}</text>`).join('')}
 ${fs.map((t) => `<polyline class="forecast" points="${X(t.a)},${Y(t.fa)} ${X(t.xStar)},${Y(t.R)} ${X(t.b)},${Y(t.fb)}"/>`).join('')}
 ${p ? `<polyline class="true" points="${p.curve.map((v) => X(v.s) + ',' + Y(v.f)).join(' ')}"/>` : ''}
 ${a.known.map((t) => `<circle cx="${X(t.s)}" cy="${Y(t.f)}" r="5" fill="#4fd8c8"/>`).join('')}</svg>`;
}
function geo(c: Contract, a: Attempt) {
  const fs = forecasts(a.known, a.kept),
    t = fs[0],
    x = best(a);
  const q = t ? quote(c, a.kept, a.known, a.kit, t.xStar) : null;
  return [
    `<div><h3>Стоимость опоры / расстояние, м</h3>${chart(a)}<p>Бирюзовый · пробы &nbsp; Янтарный · нижняя оценка</p></div>`,
    `<h2>Геолог</h2>${line('Пробы', a.known.length + ' / ' + (c.holes + Number(a.scan))) + line('Лучшая опора', num(x.s) + ' м · ' + num(x.f)) + line('Допуск', percent(c.tolerance))}
 <p>${!t || x.f - t.R <= x.f * c.tolerance ? 'Поиск завершён в оставленных участках. Склон и точность проверим при сдаче.' : 'Выберите вершину по прогнозу или укажите точку на графике.'}</p>
 ${line('Проба / точный шаг', num(quote(c, a.kept, a.known, a.kit, -1).cost) + ' / ' + (q ? num(q.cost) : '—'))}
 <div class="choices">${fs
   .slice(0, 6)
   .sort((a, b) => a.a - b.a)
   .map((v) => btn('drill:' + v.xStar, num(v.xStar) + ' м · ' + num(v.R)))
   .join('')}</div>
 ${a.kit.includes(2) && !a.scan ? a.kept.map((d, i) => btn('scan:' + (d.x0 + d.x1) / 2, 'Скан ' + (i + 1))).join('') : ''}
 <p>${btn('board', 'Собрать террасу', 'primary')}</p>`,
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
        'lock:' + i,
        m
          ? icon(m.type) + MODULE_CATALOG[m.type].short + (m.locked ? '<small>LOCK</small>' : '')
          : input
            ? '→'
            : rock
              ? '▲'
              : '·',
        rock ? 'rock' : input ? 'source' : m ? m.type + (m.locked ? ' sel' : '') : '',
        !m || wet,
        m ? 'title="' + MODULE_CATALOG[m.type].hint + '"' : '',
      );
    })
    .join('')}</div>`;
}
function assembly(c: Contract, a: Attempt) {
  const b = a.board!;
  return [
    board(a),
    `<h2>Архитектор</h2>${b.rocks.length ? '<small>▲ базальт · нельзя занять</small>' : ''}
 ${line('Нагрузка / цель', energy(b) + ' / ' + c.target) + line('Температура', b.temp + '° / ≤ 8°') + line('Циклы', b.cycles + ' / ' + limit(c, a))}
 <p>ОП у ввода → или рядом с ГР даёт −14. ВТ защищает ГР. СЛ затеняет ГР (+12). НК усиливает СЛ.</p>
 ${btn('heat:1', 'Нагреть · ' + b.heats, '', !b.heats)} ${btn('heat:0', 'Остудить')}
 ${btn('cycle', 'Цикл ×5', energy(b) > c.target ? 'primary' : '', b.cycles >= limit(c, a))}
 <pre>${b.log.join('\n')}</pre>${btn('submit', 'На проверку', energy(b) <= c.target && b.temp <= 8 ? 'primary' : '', !b.cycles)}`,
    !b.cycles
      ? 'Запустите цикл. Модули перемещает отжиг.'
      : energy(b) <= c.target
        ? b.temp <= 8
          ? 'Можно сдавать. Проверим текущую раскладку.'
          : 'Остудите схему до 8° или ниже. Сдаётся текущая раскладка.'
        : 'LOCK по клику сохраняет модуль. Если застряли, нагрейте и запустите цикл.',
  ];
}
function result(g: Game, c: Contract, a: Attempt) {
  const r = a.report!,
    s = story[g.id - 1]!;
  return [
    `<div class="result ${r.pass ? 'live' : ''}"><div>${map(a, true)}${board(a, true)}</div>${chart(a)}</div>`,
    `<h2>${r.pass ? 'Вода пошла!' : 'Проверка'}</h2><p>${c.client} · ${r.pass ? s[2] : s[3]}</p>
 ${['Бюджет', 'Точность', 'Среда', 'Схема'].map((l, i) => line(l, r.checks[i] ? '✓' : ['Сэкономьте на трубе', 'Верните области и уточните опору', 'Уточните скалу 2×2', a.board!.temp > 8 ? 'Остудите до 8°' : 'Сблизьте ОП и ГР'][i]!)).join('')}
 ${line('Эталон', r.minima.map(num).join(' / ') + ' м') + line('Ошибка', r.error) + line('Нагрузка', energy(a.board!))}
 <p>${r.pass ? (c.id > 15 ? record(c.id, a).rank + ' · ' + num(record(c.id, a).value) : c.result + ' +' + g.earned + ' кр.') : 'Бирюзовая кривая показывает истинную стоимость.'}</p>
 ${!r.pass && a.kit.includes(7) && !a.retry ? btn('retry:1', 'К опоре') + btn('retry:0', 'К схеме') : ''}
 ${btn('back', 'Вернуться', 'primary')}`,
    'Итог по всем исходным участкам, включая исключённые.',
  ];
}
export function field(g: Game) {
  const a = g.active!,
    c = order(g.id);
  const [visual, actions, hint] =
    a.stage === 'map'
      ? survey(c, a)
      : a.stage === 'pipe'
        ? pipes(c, a)
        : a.stage === 'geo'
          ? geo(c, a)
          : a.stage === 'board'
            ? assembly(c, a)
            : result(g, c, a);
  return `<div class="terminal"><header><b>${c.name}</b>Остаток ${num(a.budget)} · монтаж ${c.mount} · ил ${a.aco?.pipeSurcharge ?? 0} <strong>Свободно ${num(remaining(c, a))}</strong>${btn('help', 'ОПТИМА')}${btn('restart', 'Заново')}</header><main><article>${visual}</article><aside>${actions}</aside></main><footer>${g.engineering ? 'L = ' + L + ' · B − F − ил = ' + num(remaining(c, a)) + ' · seed ' + c.seed + ' / ' : ''}${a.notice || (g.hint ? hint : '')}${btn('hint', g.hint ? 'Пропустить' : 'Совет')}</footer></div>`;
}
