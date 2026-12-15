import { MODULE_CATALOG, analyzeTerraceLayout, cellCenter } from '../../core';
import type { AnnealContext, UiSnapshot } from '../../core';
import type { GameStore } from '../../state/store';
import { buildTerraceSvg } from '../components/TerraceSvg';

function buildUiAnnealContext(snap: UiSnapshot): AnnealContext {
  const order = snap.activeOrder!;
  const padCell = snap.cells.find((c) => c.id === snap.padCellId);
  return {
    padSuitability: padCell?.suitability ?? order.g0,
    g0: order.g0,
    acoPathCost: snap.aco?.bestCost ?? 100,
    budgetSavings: Math.max(0, snap.B_rem - order.F),
    bestSoilCost: snap.f_best,
    preheatBonus: snap.upgrades.thermal_preheat,
  };
}

export function renderAnnealing(
  snap: UiSnapshot,
  store: GameStore,
  viewport: HTMLElement,
  controls: HTMLElement,
): void {
  const ann = snap.annealing;
  const order = snap.activeOrder;
  if (!ann || !order) return;

  const ctx = buildUiAnnealContext(snap);
  const breakdown = analyzeTerraceLayout(ann.modules, ann.inlet, ctx);
  const hotRatio = Math.min(1, ann.temperature / 26);

  const intro = document.createElement('div');
  intro.className = 'panel-box';
  intro.style.marginBottom = '12px';
  intro.innerHTML = `
    <h2 class="pixel-h2">ЭТАП 3: ТЕРРАСА 5×5 (ОТЖИГ)</h2>
    <p style="font-size:12px;color:var(--muted);margin:0;">
      Цель: E_best ≤ <strong>${ann.targetEnergy}</strong>. Клик по блоку — LOCK; T управляет смелостью перестановок.
    </p>
  `;
  viewport.appendChild(intro);

  const svg = buildTerraceSvg(ann.modules, ann.inlet, breakdown.links, {
    hotRatio,
    alive: ann.bestEnergy <= ann.targetEnergy,
    onModuleClick: (id) => store.toggleLock(id),
  });
  svg.style.maxWidth = '500px';
  viewport.appendChild(svg);

  // Module rules legend
  const rulesBox = document.createElement('div');
  rulesBox.className = 'panel-box';
  rulesBox.style.marginTop = '12px';
  rulesBox.innerHTML =
    `<h3 class="pixel-h3">ПРАВИЛА СИНЕРГИЙ (СОСЕДИ ПО СТОРОНЕ)</h3>` +
    Object.values(MODULE_CATALOG)
      .map(
        (m) =>
          `<div style="font-size:11px;color:var(--muted);margin-bottom:4px;"><strong style="color:var(--cream);">${m.short} (${m.title}):</strong> ${m.hint}</div>`,
      )
      .join('');
  viewport.appendChild(rulesBox);

  // Controls
  const maxLocks = snap.upgrades.thermal_preheat ? 2 : 1;
  const lockedCount = ann.modules.filter((m) => m.locked).length;
  const targetPassed = ann.bestEnergy <= ann.targetEnergy;

  const stats = document.createElement('div');
  stats.className = 'panel-box';
  stats.innerHTML = `
    <h3 class="pixel-h3">СОСТОЯНИЕ ОТЖИГА</h3>
    <div class="stat-row"><span class="stat-label">Температура T</span><span class="stat-val" style="color:${hotRatio > 0.5 ? 'var(--amber)' : 'var(--teal)'};">${ann.temperature}</span></div>
    <div class="stat-row"><span class="stat-label">База модулей / Синергии</span><span class="stat-val">${breakdown.baseYield} / ${breakdown.synergyDelta > 0 ? `+${breakdown.synergyDelta}` : breakdown.synergyDelta}</span></div>
    <div class="stat-row"><span class="stat-label">Вклад Этапов 1–2</span><span class="stat-val">${breakdown.stageBonusDelta > 0 ? `+${breakdown.stageBonusDelta}` : breakdown.stageBonusDelta}</span></div>
    <div class="stat-row"><span class="stat-label">Текущая энергия E</span><span class="stat-val">${ann.currentEnergy}</span></div>
    <div class="stat-row"><span class="stat-label">Лучшая E_best (в зачёт!)</span><span class="stat-val ${targetPassed ? 'ok-text' : 'danger-text'}">${ann.bestEnergy} (цель ≤ ${ann.targetEnergy})</span></div>
    <div class="stat-row"><span class="stat-label">Закреплено (LOCK)</span><span class="stat-val">${lockedCount} / ${maxLocks}</span></div>
  `;
  controls.appendChild(stats);

  const stageNote = document.createElement('div');
  stageNote.className = 'panel-box';
  const padCenter = snap.cells.find((c) => c.id === snap.padCellId);
  const posStr = padCenter ? `${Math.round(cellCenter(padCenter).x)},${Math.round(cellCenter(padCenter).y)}` : '—';
  stageNote.innerHTML = `
    <div style="font-size:11px;color:var(--muted);line-height:1.45;">
      Площадка P★ (${posStr}): G=${ctx.padSuitability} (${ctx.padSuitability >= order.g0 ? 'норма' : '+24 штраф'}).
      Экономия бюджета: ${(ctx.budgetSavings).toFixed(1)} кр. (−${(0.35 * ctx.budgetSavings).toFixed(1)} к E).
    </div>
  `;
  controls.appendChild(stageNote);

  const tempRow = document.createElement('div');
  tempRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;';
  const heatBtn = document.createElement('button');
  heatBtn.className = 'btn';
  heatBtn.textContent = 'ПОДОГРЕТЬ (×1.5)';
  heatBtn.addEventListener('click', () => store.heatOrCool(1.5));

  const coolBtn = document.createElement('button');
  coolBtn.className = 'btn';
  coolBtn.textContent = 'ОХЛАДИТЬ (×0.7)';
  coolBtn.addEventListener('click', () => store.heatOrCool(0.7));
  tempRow.append(heatBtn, coolBtn);

  const stepBtn = document.createElement('button');
  stepBtn.className = 'btn btn-teal';
  stepBtn.textContent = 'ШАГ ОТЖИГА (18 ПРОБ)';
  stepBtn.addEventListener('click', () => store.runAnnealStep());

  const autoBtn = document.createElement('button');
  autoBtn.className = 'btn';
  autoBtn.textContent = 'АВТО-ОХЛАЖДЕНИЕ ОПТИМЫ';
  autoBtn.addEventListener('click', () => store.runSolverAnneal());

  const doneBtn = document.createElement('button');
  doneBtn.className = 'btn btn-primary';
  doneBtn.textContent = 'ОТПРАВИТЬ НА ВАЛИДАЦИЮ →';
  doneBtn.addEventListener('click', () => store.finishAnnealing());

  controls.append(tempRow, stepBtn, autoBtn, doneBtn);
}
