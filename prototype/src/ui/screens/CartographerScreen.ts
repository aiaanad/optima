import {
  C_ROCK_HIT,
  cellCenter,
  mapStepCost,
  probeCost,
} from '../../core';
import type { UiSnapshot } from '../../core';
import type { GameStore } from '../../state/store';
import { buildCartographerSvg } from '../components/CartographerSvg';

type CartoTool = 'probe' | 'select' | 'pad' | 'beacon';

let currentTool: CartoTool = 'probe';

const TOOL_DESCRIPTIONS: Record<CartoTool, string> = {
  probe: `ЗОНД (САПЁР): открывает пригодность G и опасных соседей (!N). Скрытая скала бьёт бур на -${C_ROCK_HIT} кр.`,
  select: 'ОТБОР K ЗОН: отметьте до K клеток и сузьте 2×2 — меньше площадь, дешевле скважины.',
  pad: 'ПЛОЩАДКА P★: место будущей террасы в зоне заказчика (нужна почва G≥g0); сюда пойдёт водопровод от S.',
  beacon: 'МАЯК ACO: притягивает трубу к клетке, задавая сторону обхода скал и нужный коридор (ставь точечно).',
};

export function renderCartographer(
  snap: UiSnapshot,
  store: GameStore,
  viewport: HTMLElement,
  controls: HTMLElement,
): void {
  const order = snap.activeOrder;
  if (!order) return;

  const svg = buildCartographerSvg(snap, (cellId) => {
    if (currentTool === 'probe') store.probeMapCell(cellId);
    else if (currentTool === 'select') store.toggleSelectCell(cellId);
    else if (currentTool === 'pad') store.pickTerracePad(cellId);
    else store.toggleAcoBeacon(cellId);
  });
  viewport.appendChild(svg);

  const legend = document.createElement('div');
  legend.className = 'panel-box';
  legend.style.marginTop = '10px';
  legend.innerHTML = `
    <div style="font-size:11px;color:var(--cream);margin-bottom:4px;">
      <strong>S</strong> — вода &nbsp;|&nbsp;
      <strong style="color:var(--gold);">P★</strong> — место террасы &nbsp;|&nbsp;
      <strong style="color:var(--teal);">━━▸</strong> — водопровод ACO &nbsp;|&nbsp;
      <strong style="color:var(--amber);">М1/М2</strong> — маяки трассы
    </div>
    <div style="font-size:11px;color:var(--muted);">
      <strong style="color:var(--danger);">▲</strong> — скала (-${C_ROCK_HIT} кр.) &nbsp;|&nbsp;
      <strong>!N</strong> — опасных соседей &nbsp;|&nbsp;
      янтарные нити — следы феромонов
    </div>
  `;
  viewport.appendChild(legend);

  // Controls pane
  const pCost = probeCost(snap.freeProbesLeft, snap.level);
  const sCost = mapStepCost(snap.nSteps, snap.upgrades, snap.level);
  const maxBeacons = snap.upgrades.pheromone_memory ? 3 : 2;
  const padCell = snap.cells.find((c) => c.id === snap.padCellId);
  const padCenter = padCell ? cellCenter(padCell) : null;

  const statusBox = document.createElement('div');
  statusBox.className = 'panel-box';
  statusBox.innerHTML = `
    <h3 class="pixel-h3">1. САПЁР И СУЖЕНИЕ</h3>
    <div class="stat-row"><span class="stat-label">Бюджет B_rem</span><span class="stat-val">${snap.B_rem.toFixed(1)} (монтаж F=${order.F})</span></div>
    <div class="stat-row"><span class="stat-label">Зонды</span><span class="stat-val">${snap.freeProbesLeft} беспл., затем ${pCost} кр. (+${C_ROCK_HIT} за скалу)</span></div>
    <div class="stat-row"><span class="stat-label">Отобрано подобластей</span><span class="stat-val">${snap.selectedCellIds.length} / ${order.keepLimit}</span></div>
    <div class="stat-row"><span class="stat-label">Шагов сужения / Цена</span><span class="stat-val">${snap.nSteps} / ${sCost} кр.</span></div>
    <div class="stat-row"><span class="stat-label">Площадка P★ (G≥${order.g0})</span><span class="stat-val">${padCenter ? `(${padCenter.x.toFixed(0)}, ${padCenter.y.toFixed(0)})` : 'не выбрана'}</span></div>
    <div class="stat-row"><span class="stat-label">Участков трубы {D_j}</span><span class="stat-val">${snap.D_j.length}</span></div>
  `;
  controls.appendChild(statusBox);

  const toolBox = document.createElement('div');
  toolBox.className = 'panel-box';
  toolBox.innerHTML = `<h3 class="pixel-h3">ИНСТРУМЕНТ КЛИКА</h3>`;
  const toolGrid = document.createElement('div');
  toolGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;';
  const toolDesc = document.createElement('p');
  toolDesc.style.cssText = 'font-size:11px;color:var(--muted);margin:8px 0 0;line-height:1.45;';
  toolDesc.textContent = TOOL_DESCRIPTIONS[currentTool];

  const tools: Array<{ id: CartoTool; label: string }> = [
    { id: 'probe', label: 'ЗОНД (САПЁР)' },
    { id: 'select', label: 'ОТБОР K ЗОН' },
    { id: 'pad', label: 'ПЛОЩАДКА P★' },
    { id: 'beacon', label: 'МАЯК ACO' },
  ];
  for (const t of tools) {
    const b = document.createElement('button');
    b.className = currentTool === t.id ? 'btn btn-primary' : 'btn';
    b.textContent = t.label;
    b.addEventListener('click', () => {
      currentTool = t.id;
      for (const child of Array.from(toolGrid.children)) {
        (child as HTMLElement).className = 'btn';
      }
      b.className = 'btn btn-primary';
      toolDesc.textContent = TOOL_DESCRIPTIONS[t.id];
    });
    toolGrid.appendChild(b);
  }
  toolBox.append(toolGrid, toolDesc);
  controls.appendChild(toolBox);

  const narrowBtn = document.createElement('button');
  narrowBtn.className = 'btn btn-primary';
  narrowBtn.disabled = snap.selectedCellIds.length === 0 || snap.B_rem < sCost;
  narrowBtn.textContent = `СУЗИТЬ ВЫБРАННЫЕ 2×2 (-${sCost})`;
  narrowBtn.addEventListener('click', () => store.narrowSelectedCells());

  const autoNarrowBtn = document.createElement('button');
  autoNarrowBtn.className = 'btn';
  autoNarrowBtn.disabled = snap.B_rem < sCost;
  autoNarrowBtn.textContent = `АВТО-ОТБОР ОПТИМЫ (-${sCost})`;
  autoNarrowBtn.addEventListener('click', () => store.solverSelectAndNarrow());
  controls.append(narrowBtn, autoNarrowBtn);

  const acoBox = document.createElement('div');
  acoBox.className = 'panel-box';
  acoBox.innerHTML = `
    <h3 class="pixel-h3">2. ВОДОПРОВОД ACO (S → P★)</h3>
    <div style="font-size:11px;color:var(--muted);margin-bottom:8px;line-height:1.45;">
      Маяков: ${snap.aco?.beacons.length ?? 0}/${maxBeacons} (тянут трубу в нужную сторону). Разведка — обходы, Фиксация — русло.
    </div>
  `;

  const modeRow = document.createElement('div');
  modeRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;';
  const expBtn = document.createElement('button');
  expBtn.className = snap.aco?.mode === 'explore' ? 'btn btn-teal' : 'btn';
  expBtn.disabled = !snap.aco;
  expBtn.textContent = 'РАЗВЕДКА';
  expBtn.addEventListener('click', () => store.setColonyMode('explore'));

  const fixBtn = document.createElement('button');
  fixBtn.className = snap.aco?.mode === 'exploit' ? 'btn btn-teal' : 'btn';
  fixBtn.disabled = !snap.aco;
  fixBtn.textContent = 'ФИКСАЦИЯ';
  fixBtn.addEventListener('click', () => store.setColonyMode('exploit'));
  modeRow.append(expBtn, fixBtn);

  const waveBtn = document.createElement('button');
  waveBtn.className = 'btn btn-teal';
  waveBtn.style.width = '100%';
  waveBtn.disabled = !snap.aco || !snap.padCellId;
  waveBtn.textContent = 'ПРОГНАТЬ ВОЛНУ МУРАВЬЁВ';
  waveBtn.addEventListener('click', () => store.runAcoWave());

  acoBox.append(modeRow, waveBtn);
  controls.appendChild(acoBox);

  const nextBtn = document.createElement('button');
  nextBtn.className = 'btn btn-primary';
  nextBtn.disabled = !snap.padCellId || !snap.aco || snap.D_j.length === 0;
  nextBtn.textContent = 'РАЗВЕРНУТЬ ТРУБУ В 1D →';
  nextBtn.addEventListener('click', () => store.finishCartographer());
  controls.appendChild(nextBtn);
}
