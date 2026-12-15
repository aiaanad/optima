import { ECON } from '../../core';
import type { GameState } from '../../core';
import { actions } from '../../state/gameState';
import { button, panel, row } from '../components/Button';

function detail(label: string, value: string): HTMLElement {
  const element = document.createElement('p');
  element.className = 'detail-row';
  element.textContent = `${label}: ${value}`;
  return element;
}

export function renderOrderCardScreen(s: GameState): HTMLElement {
  const screen = document.createElement('main');
  screen.className = 'screen';
  const title = document.createElement('h1');
  title.textContent = 'Карточка заказа';

  if (s.order === null) {
    screen.append(
      title,
      panel('Заказ не выбран'),
      button('В мастерскую', () => actions.cancelOrder(), { primary: true }),
    );
    return screen;
  }

  const order = s.order;
  const summary = panel(
    order.id,
    detail('Тир', String(order.tier)),
    detail('Бюджет', `₡${order.B}`),
    detail('Финальный монтаж', `₡${order.F}`),
    detail('Награда', `₡${order.R_fixed}`),
    detail(
      'Штраф при провале',
      `−₡${(ECON.FAIL_RATIO * order.R_fixed).toFixed(1)}`,
    ),
    detail('Допуск', `${(order.tol * 100).toFixed(0)}%`),
    detail('Зона заказчика', `[${order.zone.left}, ${order.zone.right}]`),
    detail('Минимальная пригодность', order.g0.toFixed(1)),
    detail('Оценка наклона L', order.L.toFixed(2)),
  );
  screen.append(
    title,
    summary,
    row(
      button('Отмена', () => actions.cancelOrder()),
      button('Взять заказ', () => actions.acceptOrder(), { primary: true }),
    ),
  );
  return screen;
}
