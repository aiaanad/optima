import type { UiSnapshot } from '../core';
import type { GameStore } from '../state/store';
import { renderConsole } from './components/OptimaConsole';
import { renderTopbar } from './components/Topbar';
import { renderAnnealing } from './screens/AnnealingScreen';
import { renderCartographer } from './screens/CartographerScreen';
import { renderGeologist } from './screens/GeologistScreen';
import { renderOrderCard } from './screens/OrderCardScreen';
import { renderPrune } from './screens/PruneScreen';
import { renderValidationResult } from './screens/ValidationResultScreen';
import { renderWorkshop } from './screens/WorkshopScreen';

export function mountApp(root: HTMLElement, store: GameStore): void {
  const render = (snap: UiSnapshot) => {
    root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'terminal-shell';

    const topbar = renderTopbar(snap, store);
    const viewport = document.createElement('main');
    viewport.className = 'viewport-pane';

    const controls = document.createElement('aside');
    controls.className = 'controls-pane';

    switch (snap.screen) {
      case 'WORKSHOP':
        renderWorkshop(snap, store, viewport, controls);
        break;
      case 'ORDER_CARD':
        renderOrderCard(snap, store, viewport, controls);
        break;
      case 'CARTOGRAPHER':
        renderCartographer(snap, store, viewport, controls);
        break;
      case 'PRUNE':
        renderPrune(snap, store, viewport, controls);
        break;
      case 'GEOLOGIST':
        renderGeologist(snap, store, viewport, controls);
        break;
      case 'ANNEALING':
        renderAnnealing(snap, store, viewport, controls);
        break;
      case 'VALIDATION':
      case 'RESULT':
        renderValidationResult(snap, store, viewport, controls);
        break;
    }

    const consoleBar = renderConsole(snap);
    shell.append(topbar, viewport, controls, consoleBar);
    root.appendChild(shell);
  };

  store.subscribe(render);
}
