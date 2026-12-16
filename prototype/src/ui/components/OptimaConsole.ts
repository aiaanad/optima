import type { UiSnapshot } from '../../core';

function buildEngineeringReadout(snap: UiSnapshot): string {
  const parts: string[] = [];
  if (snap.activeOrder) {
    parts.push(`seed=${snap.activeOrder.seed}`);
    parts.push(`B_rem=${snap.B_rem.toFixed(1)}/${snap.activeOrder.B} (F=${snap.activeOrder.F})`);
    parts.push(`L=${snap.activeOrder.L}`);
  }
  if (snap.aco) {
    const maxTau = snap.aco.edges.reduce((m, e) => Math.max(m, e.pheromone), 0);
    parts.push(
      `ACO(${snap.aco.mode}): it=${snap.aco.iterations}, maxτ=${maxTau.toFixed(2)}, cost=${Number.isFinite(snap.aco.bestCost) ? snap.aco.bestCost.toFixed(1) : '∞'}, surcharge=${snap.aco.pipeSurcharge}`,
    );
  }
  if (snap.intervals.length > 0) {
    const minR = Math.min(...snap.intervals.map((iv) => iv.R));
    parts.push(`Пиявский: R_min=${minR.toFixed(2)}, f_best=${snap.f_best.toFixed(2)}`);
  }
  if (snap.annealing) {
    parts.push(
      `SA: T=${snap.annealing.temperature}°, E=${snap.annealing.currentEnergy} (цель≤${snap.annealing.targetEnergy})`,
    );
  }
  return parts.join(' | ');
}

export function renderConsole(snap: UiSnapshot): HTMLElement {
  const footer = document.createElement('footer');
  footer.className = 'console-pane';

  const speaker = document.createElement('div');
  speaker.className = 'console-speaker';
  speaker.textContent = `ОПТИМА ${snap.optimaVersion} // ТЕЛЕМЕТРИЯ`;

  const msg = document.createElement('div');
  msg.className = 'console-text';
  msg.textContent = snap.lastMessage;

  footer.append(speaker, msg);

  if (snap.engineeringMode) {
    const eng = document.createElement('div');
    eng.className = 'console-eng';
    const text = buildEngineeringReadout(snap);
    eng.textContent = text ? `[ИНЖ] ${text}` : '[ИНЖ] Ожидание запуска заказа.';
    footer.appendChild(eng);
  }

  return footer;
}
