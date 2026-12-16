import '../../prototype/src/styles/tokens.css';
import './ui/style.css';
import { fresh, play } from './state/game';
import { load, save } from './state/save';
import { shop } from './ui/shop';
import { field } from './ui/field';
import { tools, archive, finale, trials } from './ui/world';
import { btn } from './ui/helpers';
import { quote } from './core/profile';
import { order } from './campaign/orders';
const root = document.querySelector<HTMLElement>('#app')!;
let { game: g, error } = load();
function modal() {
  if (!g.panel) return '';
  const content =
    g.panel === 'trials'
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
              : `<h2>ОПТИМА · Справка</h2><p>Зондируйте участки со знаком вопроса. Уточните 2×2 и выберите чистую площадку. Маяк направляет разведку в обход ила. Фиксация усиливает старый след.</p>
 <p>До фиксации сравните доплату за ил ≈ и длину трубы. Числа рядом с зондом показывают прочность и число опасных соседей. Базальт не принимает модули. Ввод воды зависит от метра выбранной опоры.</p>
 <p>Пробурите у нижней вершины пилы прогноза. Удалённый участок останется в эталоне. В печи нажмите модуль для LOCK. Охладите удачную схему до 8°.</p>
 ${g.engineering ? '<p>R = (f₁ + f₂ − L·Δs) / 2. Чем ниже R, тем перспективнее интервал. Отжиг принимает рост нагрузки ΔE с вероятностью exp(−ΔE/T).</p>' : ''}
 ${btn('hint', g.hint ? 'Скрыть советы' : 'Вернуть советы')} ${btn('eng', 'Формулы ' + (g.engineering ? 'вкл' : 'выкл'))} ${btn('reset', 'Сброс')}</p>`;
  return `<dialog><div>${content}</div><p>${btn('close', 'Закрыть', 'primary')}</p></dialog>`;
}
function draw(key = '') {
  root.innerHTML =
    (g.active ? field(g) : g.view === 'final' ? finale(g) : shop(g)) +
    modal() +
    (error ? '<div role="alert">' + error + '</div>' : '');
  const a = g.active;
  if (a && g.hint) {
    const next =
      a.stage === 'map'
        ? a.depth
          ? '.quad .good'
          : a.selected.length < a.zones.length
            ? '.zone:not(.picked)'
            : '[data-do="narrow"]'
        : a.stage === 'pipe'
          ? !a.explored
            ? a.aco?.beacons.length
              ? '[data-do="wave:1"]'
              : '[data-do="beacon:' + Math.floor(a.zones[0]! / 8) * 8 + '"]'
            : '[data-do="pay"]'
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
function send(key: string) {
  if (key === 'erase') g = fresh();
  else play(g, key);
  error = save(g);
  draw(key);
}
root.onclick = (e) => {
  const el = e.target as Element;
  const key = el.closest('button')?.dataset.do;
  if (key) {
    send(key);
    return;
  }
  const plot = el.closest<SVGSVGElement>('svg.plot');
  const a = g.active;
  if (plot && a?.stage === 'geo') {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(plot.getScreenCTM()!.inverse());
    const lo = Number(plot.dataset.lo),
      hi = Number(plot.dataset.hi);
    const s = Number((lo + ((hi - lo) * (p.x - 42)) / 580).toFixed(4));
    const cost = quote(order(g.id), a.kept, a.known, a.kit, s).cost;
    if (confirm('Бурить на ' + s + ' м за ' + cost + ' кр.?')) send('drill:' + s);
  }
};
draw();
