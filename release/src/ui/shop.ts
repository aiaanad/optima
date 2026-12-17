import { terms } from '../core/criteria';
import { begin, limit } from '../state/expedition';
import { room, bot, desk } from '../assets/room';
import { visitor } from '../assets/visitor';
import { story } from '../content/story';
import { type Game, current, level, done } from '../state/game';
import { queue, towns } from '../campaign/orders';
import { btn, percent, pad, line } from './helpers';

export function shop(g: Game) {
  const c = current(g),
    stage = level(g),
    ret = g.view === 'return',
    talk = g.view === 'talk' || g.view === 'deal';
  const [request, answer, yes, no] = story[g.id - 1]!;
  const voice = [
    'Архив обещал воду. Почему здесь соль?',
    'Карта расходится с пробами. Сверим оба источника.',
    'Я сопоставила расходы и грунт. Сколько оставим на монтаж?',
    'Начнём с измерений. Для новой карты я оставила чистый лист.',
  ][stage];
  const hot = (
    key: string,
    label: string,
    x: number,
    y: number,
    w: number,
    h: number,
    lit = false,
  ) =>
    btn(
      key,
      `<span>${label}</span>`,
      'hot ' + (lit ? 'lit' : ''),
      false,
      `style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"`,
    );
  const preview = g.view === 'deal' ? begin(c, g.id > 15 || g.practice ? [] : g.kit) : null;
  const tickets = queue(done(g));
  const art = `<svg viewBox="0 0 384 216" shape-rendering="crispEdges" aria-label="Лавка Предтеч">${room(stage, !!g.builds[1], g.kit)}${desk(stage)}${visitor(c.client, talk, ret && g.won, ret && !g.won)}${bot()}</svg>`;
  const cover = g.view === 'intro' || g.view === 'menu';
  const scene = `<div class="room">${art}<div class="controls" ${cover ? 'inert' : ''}>
 ${hot('atlas', 'Карта', 22, 4, 9, 16)}
 ${hot('tools', 'Инструменты', 62, 4, 35, 34)}
 ${hot('help', 'ОПТИМА v' + ['0.1', '1.0', '2.0', '3.0'][stage], 63, 43, 17, 36)}
 ${!ret ? hot('talk', c.client, 32, 8, 21, 52, !talk) + hot('talk', 'Осмотреть', 43, 61, 14, 19) + hot(talk ? 'deal' : 'talk', 'Чертёж · ' + pad(c.id), 13, 80, 40, 16, talk) : ''}
 <div class="tickets">${g.view === 'shop' ? btn('contracts', 'Заказы · ' + g.xp + ' XP') : ''}${!ret && g.view !== 'deal' ? tickets.map((id) => btn('select:' + id, pad(id), id === c.id ? 'sel' : '')).join('') : ''}</div>
 ${!talk && !ret && g.view === 'shop' ? hot('trials', 'Испытания', 79, 84, 18, 11) : ''}
 ${talk || ret ? `<div class="speech"><b>${c.client}</b> ${ret ? (g.practice ? (g.won ? 'Полигон пройден.' : 'Можно повторить.') : g.won ? yes : no) : request}<br><b>ОПТИМА</b> ${ret ? (g.won ? c.result : 'Я сохранила условия. Можно повторить.') : answer + (g.view === 'talk' && [1, 6, 11, 15].includes(g.id) ? ' ' + voice : '')}</div>` : ''}
 ${ret ? `<div class="next">${btn(g.won ? 'enter' : 'start', g.won ? 'К очереди' : 'Повторить', 'primary')} ${!g.won ? btn('enter', 'К очереди') : ''}</div>` : ''}
 </div>${cover ? `<section class="cover"><small>ПРЕДТЕЧИ  /  ИНЖЕНЕРНАЯ ЛАВКА</small><h1>ОПТИМА<br><em>ТЕТИС-7</em></h1><p>${g.view === 'intro' ? 'Грунт изменился. ОПТИМА всё ещё верит старым картам. Сверьте замеры и верните воду трём поселениям.' : 'Здесь каждый метр трубы начинается с чьей-то истории.'}</p>${btn(g.view === 'intro' ? 'enter' : 'open', g.view === 'intro' ? 'Войти в мастерскую' : 'Начать', 'primary')} <a href="../">Витрина</a></section>` : ''}
 ${g.view === 'deal' ? `<section class="deal"><small>${towns[Math.floor((g.id - 1) / 5)] ?? 'Испытание'} / ${pad(c.id)}</small><h2>${c.name}</h2><p>${c.goal}${c.id > 15 || g.practice ? ' · базовый комплект' : ''}</p>${terms(c.id)}${preview ? line('Зона / прочность', preview.zone.left + '–' + preview.zone.right + ' м · ≥ ' + preview.g) + line('Пробы / циклы / волны', c.holes + Number(preview.kit.includes(2)) + ' / ' + limit(c, preview) + ' / ' + preview.waves) + line('Награда', g.practice ? 'Тренировка' : c.id > 15 ? 'Медаль' : g.builds[c.id] ? 'Повтор без выплаты' : '85 + ½ экономии · 100 XP') : ''}${line('Бюджет', c.budget + ' кр.') + line('Монтаж', c.mount + ' кр.') + line('Точность', percent(c.tolerance)) + line('Нагрузка', '≤ ' + c.target + ' · T ≤ 8°')}<p>${btn('start', 'Принять заказ', 'primary')} ${g.practice ? btn('enter', 'В лавку') : btn('talk', 'Свернуть')}</p></section>` : ''}
 </div>`;
  return scene;
}
