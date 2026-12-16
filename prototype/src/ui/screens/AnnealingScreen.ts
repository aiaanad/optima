import {
  COOL_THRESHOLD,
  MODULE_CATALOG,
  analyzeTerraceLayout,
  cellCenter,
  metropolisAcceptProb,
} from '../../core';
import type { AnnealContext, UiSnapshot } from '../../core';
import type { GameStore } from '../../state/store';
import { buildTerraceSvg } from '../components/TerraceSvg';

let sideTab: 'controls' | 'synergies' = 'controls';

function buildUiAnnealContext(snap: UiSnapshot): AnnealContext {
  const order = snap.activeOrder!;
  const padCell = snap.cells.find((c) => c.id === snap.padCellId);
  const surcharge = snap.aco?.pipeSurcharge ?? 0;
  return {
    padSuitability: padCell?.suitability ?? order.g0,
    g0: order.g0,
    acoPathCost: snap.aco?.bestCost ?? 100,
    budgetSavings: Math.max(0, snap.B_rem - surcharge - order.F),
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
  const hotRatio = Math.min(1, ann.temperature / 24);
  const isCooled = ann.temperature <= COOL_THRESHOLD;
  const targetPassed = ann.currentEnergy <= ann.targetEnergy;

  const rerender = () => {
    viewport.innerHTML = '';
    controls.innerHTML = '';
    renderAnnealing(snap, store, viewport, controls);
  };

  const intro = document.createElement('div');
  intro.className = 'panel-box';
  intro.style.cssText = 'flex-shrink:0;padding:5px 10px;';
  intro.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
      <span class="pixel-h2" style="margin:0;">ЭТАП 3: СБОРКА ТЕРРАСЫ 5×5</span>
      <span style="font-size:11px;color:var(--muted);">
        Цель: <strong style="color:var(--cream);">нагрузка ≤ ${ann.targetEnergy}</strong> и <strong style="color:var(--teal);">T ≤ ${COOL_THRESHOLD}°</strong> ·
        Клик по блоку закрепляет его (LOCK)
      </span>
    </div>
  `;
  viewport.appendChild(intro);

  const svg = buildTerraceSvg(ann.modules, ann.inlet, breakdown.links, {
    hotRatio,
    alive: targetPassed && isCooled,
    selectedModuleId: null,
    onTileClick: (_row, _col, moduleId) => {
      if (moduleId) store.toggleLock(moduleId);
    },
  });
  const svgFrame = document.createElement('div');
  svgFrame.className = 'svg-frame';
  svgFrame.appendChild(svg);
  viewport.appendChild(svgFrame);

  const tabRow = document.createElement('div');
  tabRow.className = 'tab-row';
  const ctrlTab = document.createElement('button');
  ctrlTab.className = sideTab === 'controls' ? 'btn btn-primary' : 'btn';
  ctrlTab.textContent = 'ПЕЧЬ И ШАГИ';
  ctrlTab.addEventListener('click', () => {
    sideTab = 'controls';
    rerender();
  });
  const synTab = document.createElement('button');
  synTab.className = sideTab === 'synergies' ? 'btn btn-teal' : 'btn';
  synTab.textContent = 'СВЯЗКИ БЛОКОВ';
  synTab.addEventListener('click', () => {
    sideTab = 'synergies';
    rerender();
  });
  tabRow.append(ctrlTab, synTab);
  controls.appendChild(tabRow);

  const maxLocks = snap.upgrades.thermal_preheat ? 2 : 1;
  const lockedCount = ann.modules.filter((m) => m.locked).length;
  const probPlus5 = Math.round(metropolisAcceptProb(5, ann.temperature) * 100);
  const cyclesLeft = Math.max(0, ann.maxSteps - ann.stepCount);

  if (sideTab === 'synergies') {
    const rulesBox = document.createElement('div');
    rulesBox.className = 'panel-box';
    rulesBox.innerHTML =
      `<h3 class="pixel-h3">КАК СОЧЕТАЮТСЯ СОСЕДИ</h3>` +
      Object.values(MODULE_CATALOG)
        .map(
          (m) =>
            `<div style="font-size:11px;color:var(--muted);margin-bottom:5px;line-height:1.3;"><strong style="color:var(--cream);">${m.short} (${m.title}):</strong> ${m.hint}</div>`,
        )
        .join('') +
      `<div style="font-size:11px;color:var(--teal);border-top:1px dashed var(--border);padding-top:5px;">Отдача блоков: ${breakdown.baseYield} · Связки: ${breakdown.synergyDelta > 0 ? `+${breakdown.synergyDelta}` : breakdown.synergyDelta} · Этапы 1–2: ${breakdown.stageBonusDelta > 0 ? `+${breakdown.stageBonusDelta}` : breakdown.stageBonusDelta}</div>`;
    controls.appendChild(rulesBox);

    const padCell = snap.cells.find((c) => c.id === snap.padCellId);
    const posStr = padCell ? `${Math.round(cellCenter(padCell).x)},${Math.round(cellCenter(padCell).y)}` : '—';
    const stageNote = document.createElement('div');
    stageNote.className = 'panel-box';
    stageNote.innerHTML = `
      <div style="font-size:11px;color:var(--muted);line-height:1.35;">
        Площадка P★ (${posStr}): мин. прочность ${ctx.padSuitability}.<br/>
        Чистая экономия этапов 1–2: ${ctx.budgetSavings.toFixed(1)} кр. (−${(0.35 * ctx.budgetSavings).toFixed(1)} к нагрузке).
      </div>
    `;
    controls.appendChild(stageNote);
  } else {
    const stats = document.createElement('div');
    stats.className = 'panel-box';
    stats.innerHTML = `
      <h3 class="pixel-h3">ТЕМПЕРАТУРА И НАГРУЗКА</h3>
      <div class="stat-row"><span class="stat-label">Температура (сдача ≤ ${COOL_THRESHOLD}°)</span><span class="stat-val" style="color:${isCooled ? 'var(--ok)' : 'var(--amber)'};">${ann.temperature}°</span></div>
      <div class="stat-row"><span class="stat-label">Риск шага назад (+5)</span><span class="stat-val">${probPlus5}%</span></div>
      <div class="stat-row"><span class="stat-label">Закреплено (LOCK)</span><span class="stat-val">${lockedCount} / ${maxLocks}</span></div>
      <div class="stat-row"><span class="stat-label">Циклов (по 5 попыток)</span><span class="stat-val">${ann.stepCount} / ${ann.maxSteps}</span></div>
      <div class="stat-row"><span class="stat-label">Нагрузка схемы сейчас</span><span class="stat-val ${targetPassed ? 'ok-text' : 'danger-text'}">${ann.currentEnergy} (цель ≤ ${ann.targetEnergy})</span></div>
    `;
    controls.appendChild(stats);

    const logBox = document.createElement('div');
    logBox.className = 'panel-box';
    if (ann.recentLog.length > 0) {
      logBox.innerHTML =
        `<div class="pixel-h3" style="margin-bottom:4px;">ПОСЛЕДНИЕ 5 ПОПЫТОК</div>` +
        ann.recentLog
          .map((tr) => {
            const deltaText = tr.deltaE <= 0 ? `лучше (${tr.deltaE})` : `хуже (+${tr.deltaE})`;
            const statusText = tr.accepted
              ? tr.deltaE <= 0
                ? 'ВЗЯЛИ'
                : 'РИСК: ВЗЯЛИ'
              : 'ОТКАЗ';
            const color = tr.accepted ? (tr.deltaE <= 0 ? 'var(--ok)' : 'var(--amber)') : 'var(--muted)';
            return `<div style="font-size:10px;line-height:1.3;display:flex;justify-content:space-between;gap:6px;color:${color};">
              <span>${tr.desc} · ${deltaText}</span>
              <strong>${statusText}</strong>
            </div>`;
          })
          .join('');
    } else {
      logBox.innerHTML = `<div style="font-size:11px;color:var(--muted);line-height:1.35;">
        На высокой температуре схема смело ломает старую раскладку ради новой. Закрепите удачную пару (клик по блоку) и постепенно остудите.
      </div>`;
    }
    controls.appendChild(logBox);

    const tempRow = document.createElement('div');
    tempRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;';
    const heatBtn = document.createElement('button');
    heatBtn.className = 'btn';
    heatBtn.disabled = ann.reheatsLeft <= 0;
    heatBtn.textContent = `НАГРЕТЬ (${ann.reheatsLeft})`;
    heatBtn.addEventListener('click', () => store.heatOrCool(1.5));

    const coolBtn = document.createElement('button');
    coolBtn.className = 'btn';
    coolBtn.textContent = 'ОСТУДИТЬ (×0.7)';
    coolBtn.addEventListener('click', () => store.heatOrCool(0.7));
    tempRow.append(heatBtn, coolBtn);

    const stepBtn = document.createElement('button');
    stepBtn.className = 'btn btn-teal';
    stepBtn.disabled = cyclesLeft <= 0;
    stepBtn.textContent = `ПРОБНЫЙ ЦИКЛ: 5 ШАГОВ (${cyclesLeft} ост.)`;
    stepBtn.addEventListener('click', () => store.runAnnealStep());

    const doneBtn = document.createElement('button');
    doneBtn.className = isCooled ? 'btn btn-primary' : 'btn';
    doneBtn.textContent = isCooled ? 'ОТПРАВИТЬ НА ПРОВЕРКУ →' : `СНАЧАЛА ОСТУДИТЕ (≤ ${COOL_THRESHOLD}°) →`;
    doneBtn.addEventListener('click', () => store.finishAnnealing());

    controls.append(tempRow, stepBtn, doneBtn);
  }
}
