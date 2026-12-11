import type { GameState, ValidationResult } from '../../core';
import { actions } from '../../state/gameState';
import { button, panel } from '../components/Button';

function checkRow(label: string, result: ValidationResult['budget']): HTMLElement {
  const element = document.createElement('p');
  element.className = result.pass ? 'validation-row pass' : 'validation-row fail';
  element.textContent = result.pass
    ? `${label}: PASS`
    : `${label}: FAIL — ${result.reason ?? 'Проверка не пройдена'}`;
  return element;
}

export function renderValidationScreen(s: GameState): HTMLElement {
  const screen = document.createElement('main');
  screen.className = 'screen';
  const title = document.createElement('h1');
  title.textContent = 'Валидация';

  const result = s.validation;
  const checks =
    result === null
      ? panel('Проверки не выполнены')
      : panel(
          'Результаты проверки',
          checkRow('Бюджет', result.budget),
          checkRow('Точность', result.accuracy),
          checkRow('Среда', result.environment),
        );

  screen.append(
    title,
    checks,
    button('Завершить', () => actions.finishResult(), {
      primary: true,
      disabled: result === null,
    }),
  );
  return screen;
}
