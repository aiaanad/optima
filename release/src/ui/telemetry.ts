import { supported, uncertainty, supportText } from '../core/criteria';
import { analyzeTerraceLayout, MODULE_CATALOG } from '../../../prototype/src/core/annealing';
import { isInsideIntervals } from '../../../prototype/src/core/geologist';
import { at, energy, adjacent, pos, type Board } from '../core/board';
import { estimate, forecasts, L } from '../core/profile';
import { segments } from '../core/route';
import { best, remaining, type Attempt } from '../state/expedition';
import { level, done, type Game } from '../state/game';
import { order, queue } from '../campaign/orders';
import type { Contract } from '../campaign/types';
import { btn, line, num, percent, pad } from './helpers';

export const version = (g: Game) => ['0.1', '1.0', '2.0', '3.0'][level(g)];
export const lengthOf = (a: Attempt) =>
  segments(a.aco?.bestPathPoints ?? []).reduce((s, p) => s + p.length, 0);
export function ruler(a: Attempt, editable = false) {
  const w = lengthOf(a);
  if (!w) return '';
  return `<div class="ruler"><span>0 м</span><span>${num(w)} м</span><div>${a.initial
    .map((v, i) => {
      const kept = a.kept.includes(v);
      return btn(
        'keep:' + i,
        String(i + 1),
        kept ? 'kept' : 'cut',
        !editable || a.initial.length < 2,
        `style="left:${(100 * v.x0) / w}%;width:${(100 * (v.x1 - v.x0)) / w}%" aria-pressed="${kept}" title="${num(v.x0)}–${num(v.x1)} м"`,
      );
    })
    .join(
      '',
    )}${a.known.map((p) => `<i style="left:${(100 * p.s) / w}%" title="${num(p.s)} м"></i>`).join('')}</div></div>`;
}
export function consoleBar(g: Game, a: Attempt, c: Contract, hint: string) {
  const stage = a.report
    ? 5
    : a.stage === 'board'
      ? 4
      : a.stage === 'geo'
        ? 3
        : a.estimating
          ? 2
          : a.aco
            ? 1
            : 0;
  const r = a.aco,
    b = a.stage === 'board' || a.report ? a.board : null,
    t = a.known.length ? forecasts(a.known, a.kept)[0] : null;
  const data = [
    'G ≥ ' + a.g,
    'B − F − ил = ' + num(remaining(c, a)),
    r ? 'ACO ×' + r.iterations + ' · ' + num(lengthOf(a)) + ' м' : 'Масштаб ×' + 2 ** a.depth,
    t ? 'L ' + L + ' · R min ' + num(t.R) + ' · f best ' + num(best(a).f) : '',
    b ? 'E ' + energy(b) + ' · T ' + b.temp + '°' : '',
  ]
    .filter(Boolean)
    .join(' / ');
  return `<footer><div><b>ОПТИМА v${version(g)}</b> · ${['Разведка', 'Труба', 'Участки', 'Опора', 'Терраса', 'Сдача'].map((s, i) => (i === stage ? `<strong>${s}</strong>` : (i < stage ? '✓ ' : '') + s)).join(' › ')}
 <div role="status">${a.notice || (g.hint ? hint : '')} </div>
 ${a.events.length && !a.report ? `<small>${a.events.at(-1)}</small>` : ''}
 ${g.engineering ? `<div class="signal">${data}</div>` : ''}</div><div>${btn('eng', 'ИНЖ', g.engineering ? 'sel' : '')}${btn('hint', g.hint ? 'Скрыть совет' : 'Совет')}</div></footer>`;
}
export function budget(a: Attempt, c: Contract) {
  return (
    line('Начальный бюджет', c.budget) +
    a.ledger.map((v) => line(v.label, '−' + num(v.cost))).join('') +
    line('Монтаж / ил', c.mount + ' / ' + (a.aco?.pipeSurcharge ?? 0)) +
    line('Свободно', num(remaining(c, a)) + ' кр.')
  );
}
export function attempts(g: Game, id: number) {
  const rows = g.history[id] ?? [];
  if (!rows.length) return '';
  const wins = rows.filter((v) => v.pass);
  const records = wins.length
    ? line(
        'Лучшая экономия / нагрузка',
        num(Math.max(...wins.map((v) => v.free))) +
          ' / ' +
          num(Math.min(...wins.map((v) => v.energy))),
      ) +
      line(
        'Мин. ошибка / проб',
        num(Math.min(...wins.map((v) => v.error))) + ' / ' + Math.min(...wins.map((v) => v.holes)),
      )
    : '';
  return `<details><summary>Попытки · ${rows.length}</summary>${records}<table><thead><tr><th>№</th><th>Остаток</th><th>Δ цены</th><th>Проб</th><th>Нагрузка</th></tr></thead><tbody>${rows.map((v, i) => `<tr><td>${i + 1} ${v.pass ? '✓' : '×'}</td><td>${num(v.free)}</td><td>${num(v.error)}</td><td>${v.holes}</td><td>${v.energy}</td></tr>`).join('')}</tbody></table></details>`;
}
export function contracts(g: Game) {
  return `<h2>Очередь · ОПТИМА v${version(g)}</h2>${line('Развитие', g.xp + ' XP · ' + g.credits + ' кр.')}${line('Завершено', done(g).filter((i) => i <= 15).length + ' / 15')}<p>Обновления после заказов 05, 10 и 15.</p>${queue(
    done(g),
  )
    .map((id) => {
      const c = order(id);
      return `<section>${btn('select:' + id, pad(id) + ' · ' + c.name)} ${c.client}<p>${c.goal}</p>${line('Бюджет / монтаж', c.budget + ' / ' + c.mount)}${line('Допуск / нагрузка', percent(c.tolerance) + ' / ≤ ' + c.target)}</section>`;
    })
    .join(
      '',
    )}${btn('atlas', 'Архив')} ${btn('trials', 'Испытания')}<h3>Свободный режим</h3><p>Пятнадцать карт кампании с воспроизводимыми запасами ресурсов. Без покупок и наград.</p><label>Номер <input id="seed" type="number" min="1" max="999999" value="${1 + (g.steps.length % 999999)}"></label>${btn('practice', 'На полигон')}`;
}
export function diagnostics(a: Attempt, c: Contract) {
  const r = a.report!,
    b = a.board!,
    x = best(a),
    free = remaining(c, a);
  const lost = r.minima.filter((s) => !isInsideIntervals(s, a.kept));
  const items = [
    ['Смета', free < 0 ? 'Дефицит ' + num(-free) + ' кр.' : 'Остаток ' + num(free) + ' кр.'],
    [
      'Опора',
      (r.precise ? 'В допуске' : 'Вне допуска') +
        ' · ' +
        (r.gentle ? 'склон пологий' : 'крутой склон'),
    ],
    ['Среда', 'G ' + a.pad!.suitability + ' ≥ ' + a.g + ' · ' + num(lengthOf(a)) + ' м'],
    ['Схема', energy(b) + ' / цель ≤ ' + c.target + ' · ' + b.temp + '° / ≤ 8°'],
  ];
  return (
    items.map(([name, value], i) => line((r.checks[i] ? '✓ ' : '× ') + name, value!)).join('') +
    (a.rules.gap ? line('Разрыв / предел', num(uncertainty(a)) + '% / ' + a.rules.gap + '%') : '') +
    (a.rules.anchor && !supported(b) ? '<p>' + supportText + '</p>' : '') +
    line('Стоимость / минимум', num(x.f) + ' / ' + num(r.min)) +
    line('Ошибка цены / допуск', num(r.error) + ' / ' + num(c.tolerance * r.min)) +
    line(
      'До минимума / допуск, м',
      num(Math.min(...r.minima.map((s) => Math.abs(s - x.s)))) +
        ' / ' +
        num(c.tolerance * lengthOf(a)),
    ) +
    line('Склон / предел', num(r.slope) + ' / ' + num(L * 0.55)) +
    `<p>Достаточно допуска по цене или расстоянию. Склон проверяется всегда.</p>${lost.map((s) => `<p>Минимум ${num(s)} м остался на исключённом участке № ${1 + a.initial.findIndex((v) => s >= v.x0 && s <= v.x1)}. Экономия на всех исключённых краях — ${num(estimate(c, a.initial, a.kit).cost - estimate(c, a.kept, a.kit).cost)} кр.</p>`).join('')}
 ${!r.gentle || !r.precise ? '<p>Уточните профиль рядом с опорой и проверьте исключённые участки.</p>' : ''}
 ${b.temp > 8 ? 'Остудите схему. ' : ''}${energy(b) > c.target ? 'Снизьте нагрузку ещё на ' + num(energy(b) - c.target) + '.' : ''}`
  );
}
export function breakdown(b: Board) {
  const first = b.inputs[0]!,
    info = analyzeTerraceLayout(b.modules, pos(first), b.context);
  for (const m of b.modules) {
    const extra = b.inputs.slice(1).find((i) => adjacent(at(m), i));
    if (m.type === 'DESALINATOR' && !adjacent(at(m), first) && extra !== undefined) {
      info.links.push({ from: m, to: pos(extra), delta: -14, label: 'Второй ввод', kind: 'pipe' });
      info.synergyDelta -= 14;
    }
  }
  const stage = energy(b) - info.baseYield - info.synergyDelta;
  return `<details><summary>Связки блоков · ${info.synergyDelta}</summary>${line('Модули', info.baseYield)}${line('Трасса, опора и экономия', num(stage))}
 ${info.links.map((v) => line(v.from.row * 5 + v.from.col + 1 + ' ↔ ' + (v.to.row * 5 + v.to.col + 1) + ' · ' + v.label, (v.delta > 0 ? '+' : '') + v.delta)).join('')}
 ${Object.values(MODULE_CATALOG)
   .map((v) => `<p><b>${v.short} · ${v.title} (−${v.baseYield})</b> ${v.hint}</p>`)
   .join('')}</details>`;
}
export function trend(b: Board, c: Contract) {
  const h = b.history?.length ? b.history : [energy(b)];
  const min = Math.min(c.target, ...h),
    max = Math.max(c.target, ...h);
  const y = (e: number) => 66 - (56 * (e - min)) / (max - min || 1);
  const points = (record: boolean) => {
    let low = Infinity;
    return h
      .map((e, i) => {
        low = Math.min(low, e);
        return (i * 320) / (h.length - 1 || 1) + ',' + y(record ? low : e);
      })
      .join(' ');
  };
  return `<div class="trend">Шаг ${h.length - 1} · минимум ${Math.min(...h)} · цель ${c.target}<svg viewBox="0 0 320 76"><path d="M0 ${y(c.target)}h320" stroke="#ffd488" stroke-dasharray="4 4"/><polyline points="${points(false)}" stroke="#4fd8c8"/><polyline points="${points(true)}" stroke="#fff0cb" stroke-dasharray="2 3"/></svg></div>`;
}

export function lesson(c: Contract, a: Attempt, g: Game) {
  if (!g.hint) return '';
  const goal =
    c.id <= 2
      ? 'Сравните нижнюю границу прочности с нормой. Знак ▲? требует уточнения.'
      : c.id <= 4
        ? 'Сравните путь до и после маяка. Короткая трасса может обойтись дороже из-за ила.'
        : c.id === 5
          ? 'Сверяйте смету в разделе «Проект». Резерв потребуется при сдаче.'
          : c.id <= 7
            ? 'Смотрите, как меняется разрыв между лучшим замером и нижней оценкой.'
            : c.id <= 9
              ? 'Исключённые области останутся в эталоне. Сравните риск и экономию.'
              : c.id <= 10
                ? 'Сохранённый бюджет снижает нагрузку террасы.'
                : c.id <= 12
                  ? 'Следите за соседями модулей. LOCK сохранит удачную связку при отжиге.'
                  : c.id <= 15
                    ? 'Сопоставьте цену трассы, стоимость опоры и экономию в разборе схемы.'
                    : c.goal;
  const last = g.history[g.practice ? -g.practice : g.id]?.at(-1);
  return `<details class="lesson" ${!a.events.length && a.stage === 'map' ? 'open' : ''}><summary>${c.client} · ${c.name}</summary><p>${goal}</p>${last ? line('Прошлая попытка · остаток / нагрузка', num(last.free) + ' / ' + last.energy) : ''}</details>`;
}
export function advice(g: Game, a: Attempt, c: Contract, defaultHint: string) {
  const stage = level(g);
  if (a.report) return defaultHint;
  if (a.stage === 'board' && a.board) {
    const b = a.board;
    if (a.rules.anchor && !supported(b)) return supportText;
    if (b.partial)
      return 'До конца цикла ' + (5 - b.partial) + ' шагов. Сдаётся текущая раскладка.';
    if (b.cycles >= c.cycles + Number(a.kit.includes(8)) && energy(b) > c.target)
      return 'Циклы закончились. В отчёте можно проверить остальные условия.';
    if (stage >= 2 && b.modules.some((m) => m.locked) && energy(b) > c.target)
      return 'Если нагрузка перестала снижаться, проверьте связки закреплённых модулей.';
  }
  if (a.stage === 'geo') {
    if (a.rules.gap && uncertainty(a) <= a.rules.gap)
      return 'Разрыв в пределах нормы. На сдаче проверим склон и исключённые участки.';
    if (a.rules.gap && uncertainty(a) > a.rules.gap)
      return 'Уточните нижнюю оценку. Разрыв = (лучшая цена − R min) / лучшая цена.';
    const v = forecasts(a.known, a.kept)[0];
    if (!v || best(a).f - v.R <= best(a).f * c.tolerance)
      return 'Разрыв мал. Оценка учитывает только оставленные участки.';
    if (stage >= 1)
      return (
        'Сохраняйте резерв. Нижняя оценка допускает улучшение на ' + num(best(a).f - v.R) + '.'
      );
  }
  if (a.estimating && stage === 3)
    return (
      'Для разметки оставлено участков ' +
      a.kept.length +
      ' из ' +
      a.initial.length +
      '. Проверьте стоимость краёв перед оплатой.'
    );
  return defaultHint;
}
