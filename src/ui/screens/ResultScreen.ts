import type { GameState } from '../../core';
import { actions } from '../../state/gameState';
import { button, panel } from '../components/Button';

function paragraph(value: string, className?: string): HTMLElement {
  const element = document.createElement('p');
  element.textContent = value;
  if (className !== undefined) {
    element.className = className;
  }
  return element;
}

export function renderResultScreen(s: GameState): HTMLElement {
  const screen = document.createElement('main');
  screen.className = 'screen';
  const title = document.createElement('h1');
  title.textContent = 'Итог экспедиции';

  const succeeded = s.validation?.allPass === true;
  const earnedXP = succeeded ? 100 : 20;
  const results = panel(
    succeeded ? 'Заказ выполнен' : 'Заказ провален',
    paragraph(`Награда / штраф: ₡${s.lastReward.toFixed(1)}`, 'result-value'),
    ...(succeeded && s.order !== null
      ? [paragraph(`Экономия: ₡${(s.B_rem - s.order.F).toFixed(1)}`)]
      : []),
    paragraph(`Начислено XP: ${earnedXP}`),
    paragraph(`Текущий уровень: ${s.level}`),
    paragraph(`Кредиты: ₡${s.credits.toFixed(1)}`),
  );

  screen.append(
    title,
    results,
    button('В мастерскую', () => actions.goWorkshop(), { primary: true }),
  );
  return screen;
}
