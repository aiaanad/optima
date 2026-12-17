import '../../prototype/src/styles/tokens.css';
import './ui/style.css';
import { fresh, play } from './state/game';
import { load, save } from './state/save';
import { shop } from './ui/shop';
import './ui/terminal.css';
import { budget, contracts, ruler } from './ui/telemetry';
import { route } from './core/route';
import { analyzeTerraceLayout } from '../../prototype/src/core/annealing';
import { pos, adjacent, energy, at, shift } from './core/board';
import { supported } from './core/criteria';
import { remaining, limit } from './state/expedition';
import { inProbe, probeCost } from './state/cartographer';
import { field, chart, map } from './ui/field';
import { tools, archive, finale, trials } from './ui/world';
import { btn, num } from './ui/helpers';
import { drillOffer } from './state/expedition';
import { current } from './state/game';
const root = document.querySelector<HTMLElement>('#app')!;
let { game: g, error } = load();
function modal() {
  if (!g.panel) return '';
  const content =
    g.panel === 'contracts'
      ? contracts(g)
      : g.panel === 'project' && g.active
        ? `<h2>${current(g).name}</h2>${budget(g.active, current(g))}${ruler(g.active)}<details><summary>Карта проекта</summary>${map(g.active, true)}</details><details><summary>Ход работ</summary>${g.active.events.map((s) => `<p>${s}</p>`).join('')}</details>`
        : g.panel === 'trials'
          ? trials(g)
          : g.panel === 'tools'
            ? tools(g)
            : g.panel === 'atlas' || g.panel.startsWith('archive:')
              ? archive(g)
              : g.panel === 'restart'
                ? 'Повторить вылазку с начальным бюджетом? ' +
                  btn('start', 'Повторить') +
                  ' ' +
                  btn('enter', 'Прервать и в лавку')
                : g.panel === 'reset'
                  ? 'Стереть весь прогресс релиза? ' + btn('erase', 'Стереть')
                  : `<h2>ОПТИМА · Справка</h2><p>Зонд открывает клетку и всех соседей по сторонам и диагоналям. Число после ! показывает, сколько соседей заняты скалой или слишком слабы. Удар о скалу в центре требует ремонта. Соседние скалы безопасны.</p>
 <p>Отбором отметьте перспективные клетки, разделите их на четыре части и выберите площадку P★ в зоне заказчика. Нижняя граница прочности должна быть не ниже нормы. ▲? означает скальные вкрапления.</p>
 <p>Маяк пути ставится и снимается щелчком по карте. Выберите «Разведка» для обхода или «Фиксация» для усиления следа, затем нажмите «Пустить поток».</p>
 <p>До фиксации сравните доплату за ил ≈ и длину трубы. Базальт не принимает модули. Ввод воды зависит от метра выбранной опоры.</p>
 <p>Наведите курсор на график, чтобы узнать цену. Щелчок сразу оплачивает пробу. Удалённый участок останется в эталоне. В печи нажмите модуль для LOCK. Охладите удачную схему до 8°.</p>
 <p>Если участков несколько, один раз получите примерную цену в середине выбранного участка кнопкой «Эхо». Исключение участка экономит деньги. Если там останется единственный минимум, даже хороший результат на остальных участках может не пройти проверку.</p>
 <p>С заказа 06 сверяйте разрыв с пределом на чертеже. Чем ближе лучшая цена к нижней оценке, тем меньше можно выиграть новой пробой. Склон и точность проверяются отдельно.</p>
 <p>После цикла можно потратить нагрев на перенос или обмен двух незакреплённых модулей. В заказах 09–15 соедините оранжерею с опреснителем по стороне. Закрепите один из них или дайте оранжерее второго соседа из ОП, НК или ВТ.</p>
 ${g.engineering ? '<p>R = (f₁ + f₂ − L·Δs) / 2. Чем ниже R, тем перспективнее интервал. Разрыв = 100 × max(0, f_best − R_min) / f_best. Отжиг принимает рост нагрузки ΔE с вероятностью exp(−ΔE/T).</p>' : ''}
 ${btn('motion', 'Анимации · ' + (g.still ? 'выкл' : 'вкл'))}${btn('size', 'Текст · ' + (g.large ? 'крупный' : 'обычный'))}${btn('hint', g.hint ? 'Скрыть советы' : 'Вернуть советы')} ${btn('eng', 'Формулы ' + (g.engineering ? 'вкл' : 'выкл'))} ${btn('reset', 'Сброс')}</p>`;
  return `<dialog><div>${content}</div><p>${btn('close', 'Закрыть', 'primary')}</p></dialog>`;
}
let auto = 0,
  zoom = -1,
  pins = false;
const layers = new Set<string>();
function draw(key = '') {
  const before = new Map(
    Array.from(root.querySelectorAll<HTMLElement>('.layout [data-id]')).map((v) => [
      v.dataset.id,
      v.getBoundingClientRect(),
    ]),
  );
  const scroll = root.querySelector('aside')?.scrollTop ?? 0;
  const opened = Array.from(root.querySelectorAll('aside details')).map((d) =>
    d.hasAttribute('open'),
  );
  root.className = [
    ...layers,
    g.still ? 'still' : '',
    g.large ? 'large' : '',
    pins ? 'pins' : '',
  ].join(' ');
  root.innerHTML =
    (g.active ? field(g) : g.view === 'final' ? finale(g) : shop(g)) +
    modal() +
    (error ? '<div role="alert">' + error + '</div>' : '');
  const a = g.active;
  const aside = root.querySelector('aside');
  if (a?.stage === 'geo' && zoom >= 0) root.querySelector('.scope')!.innerHTML = chart(a, zoom);
  if (
    aside &&
    !['board', 'start', 'pay', 'submit', 'retry', 'estimate', 'map'].includes(key.split(':')[0]!)
  ) {
    aside.querySelectorAll('details').forEach((el, i) => (el.open = opened[i] ?? el.open));
    aside.scrollTop = scroll;
  }
  if (!g.still && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.querySelectorAll<HTMLElement>('.layout [data-id]').forEach((v) => {
      const from = before.get(v.dataset.id),
        to = v.getBoundingClientRect();
      if (from && (from.x !== to.x || from.y !== to.y))
        v.animate(
          [
            { transform: 'translate(' + (from.x - to.x) + 'px,' + (from.y - to.y) + 'px)' },
            { transform: 'none' },
          ],
          { duration: 280, easing: 'ease-out' },
        );
    });
  }
  if (auto) {
    const el = root.querySelector('[data-do="auto"]');
    if (el) el.textContent = 'Стоп';
  }
  if (a && g.hint) {
    const next =
      a.stage === 'map' || a.stage === 'pipe'
        ? a.estimating
          ? '[data-do="pay"]'
          : a.pad
            ? a.aco?.beacons.length && !a.explored
              ? a.aco.mode === 'explore'
                ? '[data-do="wave:1"]'
                : '[data-do="mode:1"]'
              : a.explored
                ? '[data-do="estimate"]'
                : '[data-do="tool:3"]'
            : a.tool === 0 && a.base.some((b, i) => b.probed && i !== a.source)
              ? '[data-do="tool:1"]'
              : '[data-do="narrow"]:not(:disabled)'
        : a.stage === 'geo'
          ? '.choices'
          : a.stage === 'board'
            ? '.primary:not(:disabled)'
            : '[data-do="back"]';
    root.querySelector(next)?.classList.add('guide');
  }
  const dialog = root.querySelector('dialog');
  if (dialog) {
    dialog.showModal();
    dialog.oncancel = (e) => {
      e.preventDefault();
      send('close');
    };
  } else if (key)
    root
      .querySelector<HTMLButtonElement>('[data-do="' + key + '"]:not(:disabled)')
      ?.focus({ preventScroll: true });
}
function send(key: string, tick = false) {
  const a = g.active,
    c = current(g);
  if (!tick && auto) {
    clearInterval(auto);
    auto = 0;
    if (key === 'auto') {
      draw();
      return;
    }
  }
  if (key === 'practice') {
    const input = root.querySelector<HTMLInputElement>('#seed');
    if (!input || !input.reportValidity() || !input.value) return;
    key += ':' + input.valueAsNumber;
  }
  if (key === 'auto' && a?.board) {
    auto = window.setInterval(
      () => {
        if (
          !a.board ||
          a.stage !== 'board' ||
          a.board.cycles >= limit(c, a) ||
          (!a.board.partial && a.board.cycles && energy(a.board) <= c.target)
        ) {
          clearInterval(auto);
          auto = 0;
          draw();
          return;
        }
        send('single', true);
      },
      g.still ? 100 : 520,
    );
    draw();
    return;
  }
  if (key === 'pins') {
    pins = !pins;
    draw();
    return;
  }
  if (key === 'trace' || key === 'risk') {
    if (layers.has(key)) layers.delete(key);
    else layers.add(key);
    draw();
    return;
  }
  if (key.startsWith('zoom:')) {
    zoom = Number(key.split(':')[1]);
    draw(key);
    return;
  }
  if (key === 'start' || key === 'pay' || key === 'enter') {
    zoom = -1;
    pins = false;
  }
  if (key === 'narrow' || key === 'estimate' || key === 'returnMap' || key === 'resurvey')
    pins = false;
  if (key.startsWith('tool:')) pins = false;
  if (pins && /^(probe|mark|pad|beacon):/.test(key)) key = 'pin:' + key.split(':')[1];
  if (key === 'erase') g = fresh();
  else play(g, key);
  error = save(g);
  draw(key);
  if (
    ['start', 'pay', 'board', 'submit', 'estimate', 'map', 'retry', 'back'].includes(
      key.split(':')[0]!,
    )
  )
    window.scrollTo(0, 0);
}
function plotPosition(e: MouseEvent) {
  const plot = (e.target as Element).closest<SVGSVGElement>('svg.plot');
  const matrix = plot?.getScreenCTM();
  if (!matrix || !plot || g.active?.stage !== 'geo') return;
  const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
  if (x < 42 || x > 622 || y < 12 || y > 300) return;
  const lo = Number(plot.dataset.lo);
  const hi = Number(plot.dataset.hi);
  return Number((lo + ((hi - lo) * (x - 42)) / 580).toFixed(4));
}
function inspect(el: Element) {
  const a = g.active;
  if (!a || g.panel) return;
  const cell = el.closest<HTMLElement>('[data-cell]');
  const i = Number(cell?.dataset.cell);
  root.querySelectorAll<HTMLElement>('[data-cell]').forEach((v) => {
    const j = Number(v.dataset.cell);
    v.classList.toggle('pulse', !pins && a.tool === 0 && inProbe(j, i, a.kit.includes(0)));
  });
  const read = root.querySelector('.readout');
  if (read)
    read.textContent = cell
      ? cell.title + (a.tool === 0 ? ' · зонд ' + probeCost(a) + ' кр.' : '')
      : '';
  root
    .querySelectorAll('.linked,.conflict')
    .forEach((el) => el.classList.remove('linked', 'conflict'));
  const module = el.closest<HTMLElement>('[data-slot]');
  const out = root.querySelector('.inspect');
  if (out && a.board && a.moving >= 0) {
    const target = el.closest<HTMLButtonElement>('.board [data-do^="move:"]');
    const n = Number(target?.dataset.do?.slice(5));
    const v = target && !target.disabled ? shift(a.board, a.moving, n) : a.board;
    out.textContent = v === a.board ? 'Выберите место для модуля № ' + (a.moving + 1)
      : 'После переноса · нагрузка ' + num(energy(v)) + ' · ' + v.temp + '°' +
        (a.rules.anchor ? (supported(v) ? ' · ГР устойчива' : ' · проверьте опору ГР') : '');
    return;
  }
  if (out && module && a.board) {
    const b = a.board,
      m = b.modules.find((v) => at(v) === Number(module.dataset.slot));
    if (m) {
      const links = analyzeTerraceLayout(b.modules, pos(b.inputs[0]!), b.context).links;
      const mark = (n: number, bad = false) =>
        root
          .querySelector('[data-do="lock:' + n + '"]')
          ?.classList.add(bad ? 'conflict' : 'linked');
      for (const v of links) {
        const x = v.from.row * 5 + v.from.col,
          y = v.to.row * 5 + v.to.col;
        if (at(m) === x || at(m) === y) mark(at(m) === x ? y : x, v.delta > 0);
      }
      if (m.type === 'DESALINATOR') for (const i of b.inputs) if (adjacent(i, at(m))) mark(i);
      const without = energy({ ...b, modules: b.modules.filter((v) => v !== m) });
      out.textContent = module.title + ' · вклад ' + num(energy(b) - without);
    }
  }
}

root.addEventListener('focusin', (e) => inspect(e.target as Element));
root.onpointerover = (e) => inspect(e.target as Element);
root.onpointermove = (e) => {
  const a = g.active;
  if (a?.stage !== 'geo') return;
  const preview = root.querySelector<HTMLElement>('.drill-preview');
  if (!preview) return;
  const s = plotPosition(e);
  const cursor = root.querySelector<SVGGElement>('.cursor');
  if (cursor) {
    const plot = cursor.closest('svg')!,
      lo = Number(plot.dataset.lo),
      hi = Number(plot.dataset.hi);
    cursor.setAttribute('visibility', s === undefined ? 'hidden' : 'visible');
    if (s !== undefined) {
      const x = 42 + ((s - lo) * 580) / (hi - lo);
      cursor.setAttribute('transform', 'translate(' + x + ' 0)');
      const label = cursor.querySelector('text')!;
      label.setAttribute('text-anchor', x > 500 ? 'end' : 'start');
      label.textContent = num(s) + ' м';
    }
  }
  if (s === undefined) {
    preview.textContent = '';
    return;
  }
  const offer = drillOffer(current(g), a, s);
  preview.textContent =
    num(s) +
    ' м · ' +
    (offer.error ||
      num(offer.cost) +
        ' кр. · останется ' +
        num(remaining(current(g), a) - offer.cost) +
        (offer.hit ? ' · скидка 20%' : ''));
};
root.oninput = (e) => {
  const slider = e.target as HTMLInputElement;
  const a = g.active;
  if (!slider.matches('.replay') || !a?.replay || !a.pad) return;
  const { prev, explore, count } = a.replay;
  const i = slider.valueAsNumber;
  const frame = route(current(g), a.active, a.source, a.pad, prev, explore, i);
  const stats = root.querySelector('.wave-data');
  if (stats)
    stats.textContent =
      'Итерация ' + i + ' · цена ' + num(frame.bestCost) + ' · ил ' + frame.pipeSurcharge + ' кр.';
  const target = root.querySelector('.cart-map .map');
  if (target) target.outerHTML = map(i === count ? a : { ...a, aco: frame, routeSilt: frame.silt });
  slider.parentElement!.querySelector('output')!.textContent = String(i);
};
root.onclick = (e) => {
  const el = e.target as Element;
  const key = el.closest('button')?.dataset.do;
  if (key) {
    send(key);
    return;
  }
  const s = plotPosition(e);
  if (s !== undefined) send('drill:' + s);
};
draw();
