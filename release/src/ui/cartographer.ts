import type { Contract } from '../campaign/types';
import type { Attempt } from '../state/expedition';
import { remaining } from '../state/expedition';
import { clean, mapCost, probeCost, C_ROCK_HIT, maxBeacons } from '../state/cartographer';
import { isCellInZone } from '../../../prototype/src/core/cartographer';
import { estimate, width, money } from '../core/profile';
import { lengthOf, ruler } from './telemetry';
import { index } from '../core/route';
import { pointOnCurve } from '../../../prototype/src/core/aco';
import { btn, line, num } from './helpers';

const coord = (i: number) => 'ABCDEFGH'[i % 8] + String(1 + Math.floor(i / 8));
const tools = ['Зонд', 'Отбор', 'Площадка P★', 'Маяк пути'];
const commands = ['probe', 'mark', 'pad', 'beacon'];

function parts(a: Attempt, root: number, enlarged: boolean) {
  const size = 2 ** a.depth;
  const buttons = a.active
    .map((cell, i) => {
      if (index(cell.id) !== root) return '';
      const x = Math.round(((cell.x0 - a.base[root]!.x0) * size) / 12.5) + 1;
      const y = Math.round(((cell.y0 - a.base[root]!.y0) * size) / 12.5) + 1;
      const valid = isCellInZone(cell, a.zone) && clean(cell, a.g);
      const title =
        coord(root) +
        ' · часть ' +
        ((y - 1) * size + x) +
        (cell.rock
          ? ', скала'
          : ', прочность ' +
            cell.suitability +
            (cell.subRock ? ', скальные вкрапления' : '') +
            (valid ? ', подходит' : ', не подходит'));
      const selected = a.parts.includes(i) || a.pad?.id === cell.id;
      const text = cell.rock
        ? '▲'
        : a.pad?.id === cell.id
          ? 'P★'
          : String(cell.suitability) + (cell.subRock && enlarged ? '▲?' : '');
      return btn(
        (a.tool === 1 ? 'mark:' : 'pad:') + i,
        text,
        selected ? 'sel' : valid ? 'good' : '',
        cell.rock || (a.tool === 1 && a.depth === 2),
        `style="grid-area:${y}/${x}" aria-label="${title}" title="${title}" aria-pressed="${selected}"`,
      );
    })
    .join('');
  return `<div class="quad q${a.depth} ${enlarged ? 'zoom' : 'mini'}">${buttons}</div>`;
}

// У зоны вертикальные границы. В первой строке те же центры столбцов, что и во всех остальных.
function zoneBand(a: Attempt) {
  const columns = a.base.slice(0, 8).map((cell) => isCellInZone(cell, a.zone));
  const first = columns.indexOf(true);
  if (first < 0) return '';
  const end = columns.lastIndexOf(true) + 2;
  const title = a.estimating
    ? ''
    : `<span>Зона заказчика · ${a.zone.left}–${a.zone.right} м</span>`;
  return `<div class="zone-band" style="grid-column:${first + 1}/${end}">${title}</div>`;
}

export function map(a: Attempt, wet = false) {
  const r = a.aco;
  const grid = a.base
    .map((b, i) => {
      const zone = isCellInZone(b, a.zone);
      const selected = a.selected.includes(i);
      const focus = !wet && !a.estimating && a.depth > 0 && (a.tool === 1 || a.tool === 2);
      if (focus && selected) return parts(a, i, false);
      const source = i === a.source;
      const pad = a.pad && i === index(a.pad.id);
      const beacon = r?.beacons.includes(b.id);
      const rock = b.probed && b.rock;
      const silt = a.routeSilt.includes(i) || (b.probed && (b.drag ?? 1) > 1.5);
      const marker = source ? 'S' : pad ? 'P★' : beacon ? 'М' + (r!.beacons.indexOf(b.id) + 1) : '';
      let info = silt ? 'ил на трассе' : 'не исследовано';
      let label = silt ? '≈' : wet ? '' : '?';
      if (rock) {
        info = 'сплошная скала';
        label = '▲';
      } else if (b.probed) {
        const soil =
          b.suitability === b.maxSuitability
            ? String(b.suitability)
            : b.suitability + '–' + b.maxSuitability;
        info =
          'прочность ' +
          soil +
          (b.subRock ? ', скальные вкрапления' : '') +
          (silt ? ', ил' : '') +
          ', опасных соседей ' +
          b.hazardCount;
        label =
          soil +
          '<small>' +
          (silt ? '≈ ' : '') +
          (b.subRock ? '▲? ' : '') +
          '!' +
          b.hazardCount +
          '</small>';
      }
      if (pad) info = 'прочность площадки ' + a.pad!.suitability;
      const title =
        coord(i) +
        (zone ? ', зона заказчика' : '') +
        (source ? ', исток' : pad ? ', площадка' : beacon ? ', маяк' : '') +
        ', ' +
        info;
      if (marker)
        label =
          '<span>' +
          marker +
          '</span>' +
          (source && !r && b.probed ? '<small>!' + b.hazardCount + '</small>' : '');
      if (wet && !marker) label = silt ? '≈' : '';
      const cls = [
        a.pins.includes(i) ? 'pinned' : '',
        zone ? 'in-zone' : '',
        selected && !r ? 'picked' : '',
        source ? 'source' : '',
        rock ? 'rock' : '',
        b.probed ? 'known' : '',
        silt ? 'silt' : '',
        beacon ? 'beacon' : '',
        pad ? 'site' : '',
      ].join(' ');
      return btn(
        commands[a.tool] + ':' + i,
        label,
        cls,
        wet || rock || focus || a.estimating,
        `data-cell="${i}" aria-label="${title}" title="${title}"`,
      );
    })
    .join('');
  const points = r?.bestPathPoints.map((p) => p.x + ',' + p.y).join(' ');
  const center = (id: string) => {
    const i = index(id);
    return [6.25 + (i % 8) * 12.5, 6.25 + Math.floor(i / 8) * 12.5];
  };
  const trails =
    r && !wet
      ? r.edges
          .filter((e) =>
            [e.from, e.to].every((id) => a.base[index(id)]?.probed || r.bestPathIds.includes(id)),
          )
          .map(
            (e) =>
              `<path d="M${center(e.from)}L${center(e.to)}" stroke="#ffd488" stroke-width=".6" opacity="${Math.min(0.85, e.pheromone / (1 + e.pheromone))}"/>`,
          )
          .join('')
      : '';
  const path = r
    ? `<svg viewBox="0 0 100 100" aria-hidden="true">
    <g class="trails">${trails}</g>
    <polyline class="clear" points="${points}" pathLength="100"/>
    ${r.bestPathPoints
      .slice(1)
      .map((p, i) => {
        const start = r.bestPathPoints[i]!;
        return r.bestPathIds.slice(i, i + 2).some((id) => a.routeSilt.includes(index(id)))
          ? `<path class="mud" d="M${start.x} ${start.y}L${p.x} ${p.y}"/>`
          : '';
      })
      .join('')}
    <polyline class="direction" points="${points}"/>
    ${!wet ? [0, 1, 2].map((n) => `<circle class="agent" r=".82" fill="#ffd488" style="offset-path:path('M${points}');animation-delay:-${n}s"/>`).join('') : ''}
  </svg>`
    : '';
  const band = wet ? '' : zoneBand(a);
  return `<div class="map ${wet ? 'wet' : ''}">${grid}${band}${path}</div>`;
}

function toolbar(a: Attempt) {
  const selected = a.depth ? a.parts : a.selected;
  const ready = selected.length > 0 && a.budget >= mapCost(a);
  const hints = [
    'Щёлкните по карте. Зонд откроет клетку и всех соседей, включая диагонали.',
    a.depth === 2
      ? 'Карта уже разделена до предела. Выберите площадку.'
      : 'Отметьте перспективные ' +
        (a.depth ? 'части' : 'клетки') +
        '. Повторный щелчок снимает отметку.',
    a.depth
      ? 'Выберите часть без скал с прочностью от ' + a.g + '. Бирюзовые подходят.'
      : 'Выберите прочный грунт в зоне заказчика. На закрытой клетке сначала сработает зонд.',
    a.pad
      ? 'Щёлкните по карте, чтобы поставить или снять маяк. Затем запустите разведку.'
      : 'Сначала установите площадку P★. Маяк поможет обойти ил.',
  ];
  const detail =
    a.depth && (a.tool === 1 || a.tool === 2)
      ? '<div class="quads">' +
        a.selected.map((i) => '<div>' + coord(i) + parts(a, i, true) + '</div>').join('') +
        '</div>'
      : '';
  const narrow =
    a.depth < 2 && (a.tool === 1 || (!a.depth && selected.length))
      ? line('Отобрано', selected.length + ' / ' + a.keepLimit * (a.depth ? 2 : 1)) +
        btn(
          'narrow',
          'Разделить на четыре части · ' + mapCost(a) + ' кр.',
          ready ? 'primary' : '',
          !ready,
        )
      : '';
  const pad = a.pad ? coord(index(a.pad.id)) + ' · прочность ' + a.pad.suitability : 'не выбрана';
  return `<h2>Картограф</h2>
    <div class="cart-tools">${tools
      .map((label, i) =>
        btn(
          'tool:' + i,
          label,
          a.tool === i ? 'sel' : '',
          false,
          'aria-pressed="' + (a.tool === i) + '"',
        ),
      )
      .join('')}</div>
    <p>${hints[a.tool]}</p>
    ${line('Площадка P★ · норма ≥ ' + a.g, pad)}
    ${line(
      'Маяки',
      (a.aco?.beacons.map((id) => coord(index(id))).join(', ') || '—') +
        ' · ' +
        (a.aco?.beacons.length ?? 0) +
        '/' +
        maxBeacons(a),
    )}
    ${
      a.tool === 0 || (!a.depth && a.tool === 2)
        ? line('Бесплатные зонды', a.probes) +
          line('Следующий зонд / ремонт', probeCost(a) + ' / ' + C_ROCK_HIT + ' кр.')
        : ''
    }
    ${detail}${narrow}
    ${a.depth && a.tool !== 3 ? btn('resurvey', 'Новый отбор · сбросить площадку и трассу') : ''}`;
}

function pipeline(a: Attempt) {
  const r = a.aco!;
  const explore = r.mode === 'explore';
  const sources =
    a.sources.length > 1
      ? a.sources
          .map((i) => btn('source:' + i, 'Исток ' + coord(i), i === a.source ? 'sel' : ''))
          .join('')
      : '';
  return `${sources}
    ${line('Длина / клеток с илом', num(lengthOf(a)) + ' м / ' + a.routeSilt.length)}
    <p>${explore ? 'Разведка ищет обход. Маяки притягивают рой.' : 'Фиксация усиливает след найденного пути.'}</p>
    <div class="trail-guide">Ярче линия — сильнее феромон. Без новых проходов след угасает. Точки показывают течение по выбранной трубе.</div>
 ${line('Цена пути / доплата за ил', num(r.bestCost) + ' / ' + r.pipeSurcharge + ' кр.')}
    <div class="pump">${btn('mode:1', 'Разведка', explore ? 'sel' : '')}
    ${btn('mode:0', 'Фиксация', explore ? '' : 'sel')}
    ${btn('wave:' + Number(explore), 'Пустить поток · ' + a.waves, '', !a.waves)}</div>
    ${a.replay ? `<label>Повтор волны · <output>${a.replay.count}</output> / ${a.replay.count}<input type="range" min="1" max="${a.replay.count}" value="${a.replay.count}" class="replay"></label><div class="wave-data" aria-live="polite"></div><p>Ползунок показывает поиск. В смете остаётся итоговая трасса.</p>` : ''}
    ${btn('estimate', 'К выбору участков трубы', 'primary', !a.initial.length)}
    ${btn('returnMap', 'Сменить площадку')}`;
}

export function cartographer(a: Attempt) {
  const hint = a.pad
    ? !a.initial.length
      ? 'Трасса не пересекает доступные участки. Измените маршрут или площадку.'
      : a.aco!.pipeSurcharge
        ? 'Красные отрезки касаются ила. Поставьте маяк на обходе и выберите «Разведка».'
        : 'Бирюзовая труба обходит ил. Можно перейти к выбору участков.'
    : a.depth
      ? 'Выберите площадку на карте или на увеличенном участке справа.'
      : 'Ищите высокий максимум прочности. Если минимум низкий, отметьте клетку и разделите её.';
  const legend = `<div class="map-legend">S исток · P★ площадка · М маяк · ≈ ил · ▲ скала · ▲? вкрапления<br>
    ! — число соседей со скалой или слабым грунтом</div>`;
  return [
    `<div class="cart-map">${map(a)}${legend}<div class="readout" aria-live="polite"></div><div class="layers">${a.depth && (a.tool === 1 || a.tool === 2) ? '' : btn('pins', 'Метки')}${btn('risk', 'Опасности')}${a.aco ? btn('trace', 'Следы роя') : ''}</div></div>`,
    toolbar(a) + (a.aco ? pipeline(a) : ''),
    hint,
  ];
}

export function estimateScreen(c: Contract, a: Attempt) {
  const r = a.aco!;
  const e = estimate(c, a.kept, a.kit);
  const all = estimate(c, a.initial, a.kit).cost;
  return [
    `<div class="estimate">${map(a)}${ruler(a, true)}<p>От истока до P★ · штриховка обозначает исключённые участки</p></div>`,
    `<h2>Участки трубы</h2>
 ${a.initial.length > 1 && !a.classic ? `<section class="terms">Один бесплатный эхосигнал на трассу. Оцените цену опоры в середине одного участка. Минимум может оказаться в стороне.<br>${a.scout ? '№ ' + (a.scout.i + 1) + ' · цена от ' + a.scout.band + ' до ' + (a.scout.band + 5) : a.initial.map((_, i) => btn('echo:' + i, 'Эхо № ' + (i + 1))).join('')}</section>` : ''}
    <p>Поиск на ${num(width(a.kept))} м · тариф ×${c.salt} · участков ${a.initial.length}</p>
 ${a.initial
   .map((x, i) => {
     const mid = pointOnCurve(r.bestPathPoints, (x.x0 + x.x1) / 2, lengthOf(a));
     const base = a.base[Math.floor(mid.y / 12.5) * 8 + Math.floor(mid.x / 12.5)]!;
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
           '№ ' +
             (i + 1) +
             (a.kept.includes(x) ? ' ✓ ' : ' + ') +
             text +
             ' · ' +
             (a.kept.includes(x) ? '−' : '+') +
             num(
               Math.abs(
                 e.cost -
                   estimate(
                     c,
                     a.kept.includes(x) ? a.kept.filter((v) => v !== x) : [...a.kept, x],
                     a.kit,
                   ).cost,
               ),
             ) +
             ' кр.',
           a.kept.includes(x) ? 'sel' : '',
         )
       : text;
   })
   .join(' ')}
 ${line('Все края / выбрано', num(all) + ' / ' + num(e.cost)) + line('Экономия / проба', num(money(all - e.cost)) + ' / ' + num(e.next)) + line('После оплаты', num(remaining(c, a) - e.cost))}
 ${!a.kept.length ? 'Верните хотя бы один участок.' : remaining(c, a) < e.cost ? 'Не хватает ' + num(e.cost - remaining(c, a)) + ' кр.' : ''}<p>После оплаты изменить трассу нельзя.</p>${btn('pay', 'Замерить края · ' + num(e.cost), 'primary', !a.kept.length || remaining(c, a) < e.cost)} ${btn('map', 'К Картографу')}`,
    a.initial.length > 1
      ? 'Исключив участок, вы сэкономите, но можете потерять лучшую опору.'
      : 'Проверьте смету. Замеры оплачиваются один раз.',
  ];
}
