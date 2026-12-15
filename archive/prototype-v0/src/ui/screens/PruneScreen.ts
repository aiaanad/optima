import type { GameState, Interval } from '../../core';
import { actions } from '../../state/gameState';
import { button, panel } from '../components/Button';

export function renderPruneScreen(s: GameState): HTMLElement {
  const screen = document.createElement('main');
  screen.className = 'screen';
  const title = document.createElement('h1');
  title.textContent = 'Прореживание областей';

  const list = document.createElement('div');
  list.className = 'interval-list';
  const selections: Array<{ input: HTMLInputElement; interval: Interval }> = [];
  for (const [index, interval] of s.D_j.entries()) {
    const label = document.createElement('label');
    label.className = 'check interval-choice';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = true;
    const description = document.createElement('span');
    description.textContent =
      `D${index + 1} · [${interval.x0.toFixed(2)}, ${interval.x1.toFixed(2)}]` +
      ` · ширина ${(interval.x1 - interval.x0).toFixed(2)}`;
    label.append(input, description);
    list.append(label);
    selections.push({ input, interval });
  }

  const confirm = button(
    'Подтвердить набор',
    () => {
      const kept = selections
        .filter(({ input }) => input.checked)
        .map(({ interval }) => interval);
      actions.confirmPrune(kept);
    },
    { primary: true, disabled: selections.length === 0 },
  );
  for (const { input } of selections) {
    input.addEventListener('change', () => {
      confirm.disabled = !selections.some(({ input: choice }) => choice.checked);
    });
  }

  screen.append(title, panel('Оставьте области для бурения', list), confirm);
  return screen;
}
