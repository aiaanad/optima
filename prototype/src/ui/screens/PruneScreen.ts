import { boreholePrice, totalIntervalsWidth } from '../../core';
import type { UiSnapshot } from '../../core';
import type { GameStore } from '../../state/store';

export function renderPrune(
  snap: UiSnapshot,
  store: GameStore,
  viewport: HTMLElement,
  controls: HTMLElement,
): void {
  const order = snap.activeOrder;
  if (!order) return;

  const info = document.createElement('div');
  info.className = 'panel-box';
  info.style.flexShrink = '0';
  info.innerHTML = `
    <h2 class="pixel-h2">ОТБОР УЧАСТКОВ ТРУБЫ</h2>
    <p style="font-size:11px;color:var(--muted);margin:0;">
      Маршрут воды выпрямлен в линию [0..${order.W} м]. Отключите лишние края — чем короче зона поиска, тем дешевле бурение.
    </p>
  `;
  viewport.appendChild(info);

  // SVG 1D strip showing D_j vs keptD_j
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 680 110');
  svg.setAttribute('class', 'svg-stage');
  svg.style.cssText = 'flex:0 0 auto;height:110px;max-height:110px;';

  const baseLine = document.createElementNS(svgNS, 'rect');
  baseLine.setAttribute('x', '20');
  baseLine.setAttribute('y', '44');
  baseLine.setAttribute('width', '640');
  baseLine.setAttribute('height', '22');
  baseLine.setAttribute('fill', '#201c1a');
  baseLine.setAttribute('stroke', '#4a3f38');
  svg.appendChild(baseLine);

  snap.D_j.forEach((iv, idx) => {
    const kept = snap.keptD_j.some(
      (k) => Math.abs(k.x0 - iv.x0) < 1e-6 && Math.abs(k.x1 - iv.x1) < 1e-6,
    );
    const x = 20 + (iv.x0 / order.W) * 640;
    const w = Math.max(4, ((iv.x1 - iv.x0) / order.W) * 640);
    const rect = document.createElementNS(svgNS, 'rect');
    rect.setAttribute('x', String(x));
    rect.setAttribute('y', '40');
    rect.setAttribute('width', String(w));
    rect.setAttribute('height', '30');
    rect.setAttribute('fill', kept ? '#1f4f48' : '#2c2421');
    rect.setAttribute('stroke', kept ? '#4fd8c8' : '#6e5d52');
    rect.setAttribute('stroke-width', '2');
    rect.style.cursor = 'pointer';
    rect.addEventListener('click', () => store.togglePruneInterval(idx));
    svg.appendChild(rect);

    const lbl = document.createElementNS(svgNS, 'text');
    lbl.setAttribute('x', String(x + w / 2));
    lbl.setAttribute('y', '32');
    lbl.setAttribute('text-anchor', 'middle');
    lbl.setAttribute('fill', kept ? '#4fd8c8' : '#9c8f80');
    lbl.setAttribute('font-size', '11');
    lbl.textContent = `Уч.${idx + 1}`;
    svg.appendChild(lbl);
  });

  viewport.appendChild(svg);

  // List of intervals
  const list = document.createElement('div');
  list.className = 'grid-cards';
  snap.D_j.forEach((iv, idx) => {
    const kept = snap.keptD_j.some(
      (k) => Math.abs(k.x0 - iv.x0) < 1e-6 && Math.abs(k.x1 - iv.x1) < 1e-6,
    );
    const card = document.createElement('div');
    card.className = 'panel-box';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span class="pixel-h3" style="margin:0;color:${kept ? 'var(--teal)' : 'var(--muted)'};">Участок ${idx + 1}</span>
        <span style="font-size:11px;">[${iv.x0.toFixed(1)} .. ${iv.x1.toFixed(1)}]</span>
      </div>
      <div style="font-size:12px;color:var(--muted);margin:6px 0;">Длина: ${(iv.x1 - iv.x0).toFixed(1)} м</div>
    `;
    const btn = document.createElement('button');
    btn.className = kept ? 'btn btn-teal' : 'btn';
    btn.style.width = '100%';
    btn.textContent = kept ? 'ОСТАВЛЕН (УБРАТЬ)' : 'ИСКЛЮЧЁН (ВЕРНУТЬ)';
    btn.addEventListener('click', () => store.togglePruneInterval(idx));
    card.appendChild(btn);
    list.appendChild(card);
  });
  viewport.appendChild(list);

  // Controls
  const widthSum = totalIntervalsWidth(snap.keptD_j);
  const p1 = boreholePrice(1, snap.keptD_j, order.W, snap.upgrades, snap.level);
  const stats = document.createElement('div');
  stats.className = 'panel-box';
  stats.innerHTML = `
    <h3 class="pixel-h3">РАСЧЁТ БУРЕНИЯ</h3>
    <div class="stat-row"><span class="stat-label">Остаток бюджета</span><span class="stat-val">${snap.B_rem.toFixed(1)} (резерв ${order.F})</span></div>
    <div class="stat-row"><span class="stat-label">Оставлено участков</span><span class="stat-val">${snap.keptD_j.length} / ${snap.D_j.length}</span></div>
    <div class="stat-row"><span class="stat-label">Длина зоны поиска</span><span class="stat-val">${widthSum.toFixed(1)} / ${order.W} м</span></div>
    <div class="stat-row"><span class="stat-label">Цена 1-й скважины</span><span class="stat-val">${p1.toFixed(1)} кр.</span></div>
    <div class="stat-row"><span class="stat-label">Проб по краям</span><span class="stat-val">${snap.keptD_j.length * 2} скв.</span></div>
  `;
  controls.appendChild(stats);

  const nextBtn = document.createElement('button');
  nextBtn.className = 'btn btn-primary';
  nextBtn.textContent = 'ЗАМЕРИТЬ КРАЯ И К ПОИСКУ ОПОРЫ →';
  nextBtn.addEventListener('click', () => store.proceedToGeologist());
  controls.appendChild(nextBtn);
}
