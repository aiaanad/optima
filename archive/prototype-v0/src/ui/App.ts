import type { GameState } from '../core';
import { store } from '../state/gameState';
import { renderCartographerScreen } from './screens/CartographerScreen';
import { renderGeologistScreen } from './screens/GeologistScreen';
import { renderOrderCardScreen } from './screens/OrderCardScreen';
import { renderPruneScreen } from './screens/PruneScreen';
import { renderResultScreen } from './screens/ResultScreen';
import { renderValidationScreen } from './screens/ValidationScreen';
import { renderWorkshopScreen } from './screens/WorkshopScreen';

function renderScreen(s: GameState): HTMLElement {
  switch (s.screen) {
    case 'WORKSHOP':
      return renderWorkshopScreen(s);
    case 'ORDER_CARD':
      return renderOrderCardScreen(s);
    case 'CARTOGRAPHER':
      return renderCartographerScreen(s);
    case 'PRUNE':
      return renderPruneScreen(s);
    case 'GEOLOGIST':
      return renderGeologistScreen(s);
    case 'VALIDATION':
      return renderValidationScreen(s);
    case 'RESULT':
      return renderResultScreen(s);
  }
}

export function mount(root: HTMLElement): void {
  const render = (s: GameState): void => {
    root.replaceChildren(renderScreen(s));
  };
  render(store.get());
  store.subscribe(render);
}
