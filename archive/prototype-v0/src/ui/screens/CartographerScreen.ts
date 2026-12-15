import { ECON } from '../../core';
import type { GameState } from '../../core';
import { actions } from '../../state/gameState';
import { button, panel, row } from '../components/Button';
import { profileStrip } from '../components/ProfileStrip';

function paragraph(value: string): HTMLElement {
  const element = document.createElement('p');
  element.textContent = value;
  return element;
}

export function renderCartographerScreen(s: GameState): HTMLElement {
  const screen = document.createElement('main');
  screen.className = 'screen';
  const title = document.createElement('h1');
  title.textContent = 'Картограф';

  if (s.order === null) {
    screen.append(title, paragraph('Нет активного заказа.'));
    return screen;
  }

  const cost =
    s.upgrades.cartographer_free_step && s.nSteps === 0 ? 0 : ECON.C_MAP;
  const profile = document.createElement('div');
  profile.className = 'profile-strip';
  profile.innerHTML = profileStrip(s, 'map');

  screen.append(
    title,
    panel('Профиль территории', profile),
    panel(
      'Параметры работы',
      paragraph(`Остаток бюджета: ₡${s.B_rem.toFixed(1)}`),
      paragraph(`Шагов выполнено: ${s.nSteps}`),
      paragraph(`Цена следующего шага: ₡${cost.toFixed(1)}`),
      paragraph(`Активных ячеек: ${s.activeCells.length} · областей: ${s.D_j.length}`),
    ),
    row(
      button(
        `Шаг (${cost.toFixed(0)} кр.)`,
        () => actions.cartographerStep(),
        { disabled: s.B_rem < cost, primary: true },
      ),
      button('Остановить', () => actions.stopCartographer()),
    ),
  );
  return screen;
}
