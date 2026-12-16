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
  probe: `ЗОНД: показывает мин..макс прочность, скрытые скалы (▲?) и вязкий ил (~). Сплошная скала ломает бур (−${C_ROCK_HIT} кр.).`,
  select: 'ОТБОР 2×2: отметьте лучшие смешанные клетки и уточните их 2×2, чтобы выделить чистую площадку без скал.',
  pad: 'ПЛОЩАДКА P★: ставится только на чистую клетку без ▲? в зоне заказчика с прочностью не ниже нормы.',
  beacon: 'МАЯК ПУТИ: притягивает муравьёв на чистый обход, чтобы труба не шла через вязкий ил (~) с переплатой.',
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
  const svgFrame = document.createElement('div');
  svgFrame.className = 'svg-frame';
  svgFrame.appendChild(svg);
  viewport.appendChild(svgFrame);

  const legend = document.createElement('div');
  legend.className = 'panel-box';
  legend.style.cssText = 'flex-shrink:0;padding:5px 10px;';
  legend.innerHTML = `
    <div style="font-size:11px;color:var(--cream);line-height:1.35;">
      <strong>S</strong> вода · <strong style="color:var(--gold);">P★</strong> терраса ·
      <strong style="color:var(--teal);">━━▸</strong> чистый обход ·
      <strong style="color:var(--danger);">━━▸</strong> путь через ил ·
      <strong style="color:var(--amber);">М</strong> маяк ·
      <strong style="color:var(--danger);">▲?</strong> скала · <strong style="color:var(--amber);">~</strong> вязкий ил
    </div>
  `;
  viewport.appendChild(legend);

  const pCost = probeCost(snap.freeProbesLeft, snap.level);
  const sCost = mapStepCost(snap.nSteps, snap.upgrades, snap.level);
  const maxBeacons = snap.upgrades.pheromone_memory ? 3 : 2;
  const padCell = snap.cells.find((c) => c.id === snap.padCellId);
  const padCenter = padCell ? cellCenter(padCell) : null;
  const acoMode = snap.aco?.mode ?? 'exploit';
  const surcharge = snap.aco?.pipeSurcharge ?? 0;

  const statusBox = document.createElement('div');
  statusBox.className = 'panel-box';
  statusBox.innerHTML = `
    <h3 class="pixel-h3">1. РАЗВЕДКА И УТОЧНЕНИЕ</h3>
    <div class="stat-row"><span class="stat-label">Остаток бюджета</span><span class="stat-val">${snap.B_rem.toFixed(1)} (резерв ${order.F})</span></div>
    <div class="stat-row"><span class="stat-label">Зонды</span><span class="stat-val">${snap.freeProbesLeft} беспл., далее ${pCost} кр.</span></div>
    <div class="stat-row"><span class="stat-label">Выбрано / Шаг 2×2</span><span class="stat-val">${snap.selectedCellIds.length}/${order.keepLimit} · шаг ${snap.nSteps} (−${sCost} кр.)</span></div>
    <div class="stat-row"><span class="stat-label">Площадка (норма ≥${order.g0})</span><span class="stat-val">${padCenter ? `(${padCenter.x.toFixed(0)}, ${padCenter.y.toFixed(0)})` : 'не выбрана'}</span></div>
    <div class="stat-row"><span class="stat-label">Участков для бурения</span><span class="stat-val">${snap.D_j.length}</span></div>
  `;
  controls.appendChild(statusBox);

  const toolBox = document.createElement('div');
  toolBox.className = 'panel-box';
  toolBox.innerHTML = `<h3 class="pixel-h3">ИНСТРУМЕНТ КЛИКА</h3>`;
  const toolGrid = document.createElement('div');
  toolGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;';
  const toolDesc = document.createElement('p');
  toolDesc.style.cssText = 'font-size:11px;color:var(--muted);margin:5px 0 0;line-height:1.3;';
  toolDesc.textContent = TOOL_DESCRIPTIONS[currentTool];

  const tools: Array<{ id: CartoTool; label: string }> = [
    { id: 'probe', label: 'ЗОНД' },
    { id: 'select', label: 'ОТБОР 2×2' },
    { id: 'pad', label: 'ПЛОЩАДКА P★' },
    { id: 'beacon', label: 'МАЯК ПУТИ' },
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
  narrowBtn.textContent = `УТОЧНИТЬ ВЫБРАННЫЕ 2×2 (−${sCost})`;
  narrowBtn.addEventListener('click', () => store.narrowSelectedCells());
  controls.appendChild(narrowBtn);

  const acoBox = document.createElement('div');
  acoBox.className = 'panel-box';
  acoBox.innerHTML = `
    <h3 class="pixel-h3">2. ВОДОПРОВОД К ТЕРРАСЕ</h3>
    <div style="font-size:11px;color:var(--muted);margin-bottom:5px;line-height:1.35;">
      Маяков: ${snap.aco?.beacons.length ?? 0}/${maxBeacons} · Волн: <strong>${snap.acoWavesLeft}</strong><br/>
      Доплата за вязкий ил:
      <strong style="color:${surcharge > 0 ? 'var(--danger)' : 'var(--ok)'};">
        ${snap.aco ? (surcharge > 0 ? `+${surcharge} кр. (через ил!)` : '0 кр. (чистый обход)') : '—'}
      </strong>
    </div>
  `;

  const modeRow = document.createElement('div');
  modeRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:5px;';
  const expBtn = document.createElement('button');
  expBtn.className = acoMode === 'explore' ? 'btn btn-teal' : 'btn';
  expBtn.disabled = !snap.aco;
  expBtn.textContent = 'РАЗВЕДКА (ОБХОД)';
  expBtn.addEventListener('click', () => store.setColonyMode('explore'));

  const fixBtn = document.createElement('button');
  fixBtn.className = acoMode === 'exploit' ? 'btn btn-teal' : 'btn';
  fixBtn.disabled = !snap.aco;
  fixBtn.textContent = 'ФИКСАЦИЯ (СЖАТЬ)';
  fixBtn.addEventListener('click', () => store.setColonyMode('exploit'));
  modeRow.append(expBtn, fixBtn);

  const waveBtn = document.createElement('button');
  waveBtn.className = 'btn btn-teal';
  waveBtn.style.width = '100%';
  waveBtn.disabled = !snap.aco || !snap.padCellId || snap.acoWavesLeft <= 0;
  waveBtn.textContent = `ПУСТИТЬ ПОТОК (${snap.acoWavesLeft})`;
  waveBtn.addEventListener('click', () => store.runAcoWave());

  acoBox.append(modeRow, waveBtn);
  controls.appendChild(acoBox);

  const nextBtn = document.createElement('button');
  nextBtn.className = 'btn btn-primary';
  nextBtn.disabled = !snap.padCellId || !snap.aco || snap.D_j.length === 0;
  nextBtn.textContent = 'К ВЫБОРУ УЧАСТКОВ ТРУБЫ →';
  nextBtn.addEventListener('click', () => store.finishCartographer());
  controls.appendChild(nextBtn);
}
