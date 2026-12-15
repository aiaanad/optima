import { boreholePrice, nextPiyavskyTarget, totalIntervalsWidth } from '../../core';
import type { UiSnapshot } from '../../core';
import type { GameStore } from '../../state/store';

let zoomMode: 'focus' | 'full' = 'focus';

export function renderGeologist(
  snap: UiSnapshot,
  store: GameStore,
  viewport: HTMLElement,
  controls: HTMLElement,
): void {
  const order = snap.activeOrder;
  if (!order) return;

  const svgNS = 'http://www.w3.org/2000/svg';
  const width = 680;
  const height = 320;
  const padL = 46;
  const padR = 20;
  const padT = 28;
  const padB = 36;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  let viewMin = 0;
  let viewMax = order.W;
  if (zoomMode === 'focus' && snap.keptD_j.length > 0) {
    const rawMin = Math.min(...snap.keptD_j.map((d) => d.x0));
    const rawMax = Math.max(...snap.keptD_j.map((d) => d.x1));
    const span = Math.max(2, rawMax - rawMin);
    const margin = Math.max(1.2, span * 0.06);
    viewMin = Math.max(0, Number((rawMin - margin).toFixed(2)));
    viewMax = Math.min(order.W, Number((rawMax + margin).toFixed(2)));
    if (viewMax - viewMin < 2) {
      const mid = (rawMin + rawMax) / 2;
      viewMin = Math.max(0, mid - 1);
      viewMax = Math.min(order.W, mid + 1);
    }
  }

  const minR = snap.intervals.length > 0 ? Math.min(...snap.intervals.map((iv) => iv.R)) : 0;
  const maxKnownF = snap.known.length > 0 ? Math.max(...snap.known.map((k) => k.f)) : 60;
  const minY = Math.min(-5, Math.floor(minR / 10) * 10 - 5);
  const maxY = Math.max(65, Math.ceil(maxKnownF / 10) * 10 + 10);

  const toX = (s: number) => padL + ((s - viewMin) / (viewMax - viewMin)) * plotW;
  const toY = (val: number) => padT + ((maxY - val) / (maxY - minY)) * plotH;

  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('class', 'svg-stage');
  svg.style.cursor = 'crosshair';

  const defs = document.createElementNS(svgNS, 'defs');
  const clip = document.createElementNS(svgNS, 'clipPath');
  clip.setAttribute('id', 'geo-plot-clip');
  const clipRect = document.createElementNS(svgNS, 'rect');
  clipRect.setAttribute('x', String(padL));
  clipRect.setAttribute('y', String(padT));
  clipRect.setAttribute('width', String(plotW));
  clipRect.setAttribute('height', String(plotH));
  clip.appendChild(clipRect);
  defs.appendChild(clip);
  svg.appendChild(defs);

  const bg = document.createElementNS(svgNS, 'rect');
  bg.setAttribute('x', String(padL));
  bg.setAttribute('y', String(padT));
  bg.setAttribute('width', String(plotW));
  bg.setAttribute('height', String(plotH));
  bg.setAttribute('fill', '#141110');
  bg.setAttribute('stroke', '#4a3f38');
  svg.appendChild(bg);

  // Kept D_j intervals (clickable zones!)
  for (const iv of snap.keptD_j) {
    const x0 = Math.max(padL, toX(iv.x0));
    const x1 = Math.min(padL + plotW, toX(iv.x1));
    if (x1 <= padL || x0 >= padL + plotW) continue;
    const rect = document.createElementNS(svgNS, 'rect');
    rect.setAttribute('x', String(x0));
    rect.setAttribute('y', String(padT));
    rect.setAttribute('width', String(Math.max(2, x1 - x0)));
    rect.setAttribute('height', String(plotH));
    rect.setAttribute('fill', 'rgba(79, 216, 200, 0.13)');
    rect.setAttribute('stroke', '#4fd8c8');
    rect.setAttribute('stroke-opacity', '0.45');
    svg.appendChild(rect);

    if (x1 - x0 > 46) {
      const ivLbl = document.createElementNS(svgNS, 'text');
      ivLbl.setAttribute('x', String((x0 + x1) / 2));
      ivLbl.setAttribute('y', String(padT + 13));
      ivLbl.setAttribute('text-anchor', 'middle');
      ivLbl.setAttribute('fill', '#4fd8c8');
      ivLbl.setAttribute('font-size', '9');
      ivLbl.textContent = `[${iv.x0.toFixed(1)}..${iv.x1.toFixed(1)}]`;
      svg.appendChild(ivLbl);
    }
  }

  // Horizontal Y reference lines
  for (let val = Math.ceil(minY / 20) * 20; val <= maxY; val += 20) {
    const y = toY(val);
    const line = document.createElementNS(svgNS, 'line');
    line.setAttribute('x1', String(padL));
    line.setAttribute('y1', String(y));
    line.setAttribute('x2', String(padL + plotW));
    line.setAttribute('y2', String(y));
    line.setAttribute('stroke', val === 0 ? '#4a3f38' : '#2e2724');
    svg.appendChild(line);

    const lbl = document.createElementNS(svgNS, 'text');
    lbl.setAttribute('x', String(padL - 6));
    lbl.setAttribute('y', String(y + 4));
    lbl.setAttribute('text-anchor', 'end');
    lbl.setAttribute('fill', '#9c8f80');
    lbl.setAttribute('font-size', '10');
    lbl.textContent = String(val);
    svg.appendChild(lbl);
  }

  // X-axis ticks (5 ticks across [viewMin, viewMax])
  for (let i = 0; i <= 4; i += 1) {
    const sTick = viewMin + ((viewMax - viewMin) * i) / 4;
    const tx = toX(sTick);
    const tickLine = document.createElementNS(svgNS, 'line');
    tickLine.setAttribute('x1', String(tx));
    tickLine.setAttribute('y1', String(padT + plotH));
    tickLine.setAttribute('x2', String(tx));
    tickLine.setAttribute('y2', String(padT + plotH + 5));
    tickLine.setAttribute('stroke', '#6e5d52');
    svg.appendChild(tickLine);

    const tLbl = document.createElementNS(svgNS, 'text');
    tLbl.setAttribute('x', String(tx));
    tLbl.setAttribute('y', String(padT + plotH + 17));
    tLbl.setAttribute('text-anchor', 'middle');
    tLbl.setAttribute('fill', '#9c8f80');
    tLbl.setAttribute('font-size', '10');
    tLbl.textContent = `${sTick.toFixed(1)} м`;
    svg.appendChild(tLbl);
  }

  const plotLayer = document.createElementNS(svgNS, 'g');
  plotLayer.setAttribute('clip-path', 'url(#geo-plot-clip)');
  svg.appendChild(plotLayer);

  const bestIv = nextPiyavskyTarget({
    keptD_j: snap.keptD_j,
    intervals: snap.intervals,
    known: snap.known,
    f_best: snap.f_best,
    s_best: snap.s_best,
    boreholes: snap.boreholes,
    converged: snap.converged,
    B_rem: snap.B_rem,
  });

  for (const iv of snap.intervals) {
    const isBestTarget =
      bestIv && Math.abs(bestIv.a - iv.a) < 1e-6 && Math.abs(bestIv.b - iv.b) < 1e-6;
    const pts = `${toX(iv.a)},${toY(iv.fa)} ${toX(iv.xStar)},${toY(iv.R)} ${toX(iv.b)},${toY(iv.fb)}`;
    const saw = document.createElementNS(svgNS, 'polyline');
    saw.setAttribute('points', pts);
    saw.setAttribute('fill', 'none');
    saw.setAttribute('stroke', isBestTarget ? '#ffb347' : '#4fd8c8');
    saw.setAttribute('stroke-width', isBestTarget ? '2.5' : '1.5');
    saw.setAttribute('stroke-dasharray', '5 3');
    plotLayer.appendChild(saw);

    if (snap.level >= 2 || snap.engineeringMode) {
      const marker = document.createElementNS(svgNS, 'circle');
      marker.setAttribute('cx', String(toX(iv.xStar)));
      marker.setAttribute('cy', String(toY(iv.R)));
      marker.setAttribute('r', isBestTarget ? '4.5' : '3');
      marker.setAttribute('fill', isBestTarget ? '#ffb347' : '#4fd8c8');
      plotLayer.appendChild(marker);
    }
  }

  for (const pt of snap.known) {
    const x = toX(pt.s);
    const y = toY(pt.f);
    const isBest = Math.abs(pt.s - snap.s_best) < 1e-4;

    const stem = document.createElementNS(svgNS, 'line');
    stem.setAttribute('x1', String(x));
    stem.setAttribute('y1', String(padT));
    stem.setAttribute('x2', String(x));
    stem.setAttribute('y2', String(y));
    stem.setAttribute('stroke', isBest ? '#78e89a' : '#9c8f80');
    stem.setAttribute('stroke-opacity', '0.45');
    plotLayer.appendChild(stem);

    const dot = document.createElementNS(svgNS, 'circle');
    dot.setAttribute('cx', String(x));
    dot.setAttribute('cy', String(y));
    dot.setAttribute('r', isBest ? '6' : '4.5');
    dot.setAttribute('fill', isBest ? '#78e89a' : '#e8ddc4');
    dot.setAttribute('stroke', '#171413');
    dot.setAttribute('stroke-width', '1.5');
    plotLayer.appendChild(dot);

    const valTxt = document.createElementNS(svgNS, 'text');
    valTxt.setAttribute('x', String(x));
    valTxt.setAttribute('y', String(Math.max(padT + 22, y - 8)));
    valTxt.setAttribute('text-anchor', 'middle');
    valTxt.setAttribute('fill', isBest ? '#78e89a' : '#e8ddc4');
    valTxt.setAttribute('font-size', '10');
    valTxt.textContent = pt.f.toFixed(0);
    plotLayer.appendChild(valTxt);
  }

  // Hover crosshair for razor-sharp drilling on zoomed intervals
  const hoverLine = document.createElementNS(svgNS, 'line');
  hoverLine.setAttribute('y1', String(padT));
  hoverLine.setAttribute('y2', String(padT + plotH));
  hoverLine.setAttribute('stroke-dasharray', '3 3');
  hoverLine.style.display = 'none';
  hoverLine.style.pointerEvents = 'none';
  svg.appendChild(hoverLine);

  const hoverLbl = document.createElementNS(svgNS, 'text');
  hoverLbl.setAttribute('y', String(padT - 8));
  hoverLbl.setAttribute('text-anchor', 'middle');
  hoverLbl.setAttribute('font-size', '10');
  hoverLbl.style.display = 'none';
  hoverLbl.style.pointerEvents = 'none';
  svg.appendChild(hoverLbl);

  const cursorToS = (clientX: number) => {
    const rect = svg.getBoundingClientRect();
    const cx = ((clientX - rect.left) / rect.width) * width;
    const rawS = viewMin + ((cx - padL) / plotW) * (viewMax - viewMin);
    return {
      cx: Math.max(padL, Math.min(padL + plotW, cx)),
      s: Math.max(viewMin, Math.min(viewMax, rawS)),
    };
  };

  svg.addEventListener('mousemove', (ev) => {
    const { cx, s } = cursorToS(ev.clientX);
    const inInterval = snap.keptD_j.some((d) => s >= d.x0 && s <= d.x1);
    hoverLine.setAttribute('x1', String(cx));
    hoverLine.setAttribute('x2', String(cx));
    hoverLine.setAttribute('stroke', inInterval ? '#78e89a' : '#9c8f80');
    hoverLine.style.display = 'block';
    hoverLbl.setAttribute('x', String(Math.max(padL + 48, Math.min(padL + plotW - 48, cx))));
    hoverLbl.setAttribute('fill', inInterval ? '#78e89a' : '#e26d5c');
    hoverLbl.textContent = inInterval ? `s=${s.toFixed(1)} м (бурить)` : `s=${s.toFixed(1)} м (вне D_j)`;
    hoverLbl.style.display = 'block';
  });

  svg.addEventListener('mouseleave', () => {
    hoverLine.style.display = 'none';
    hoverLbl.style.display = 'none';
  });

  svg.addEventListener('click', (ev) => {
    const { s } = cursorToS(ev.clientX);
    store.drillAt(s);
  });

  viewport.appendChild(svg);

  const hint = document.createElement('p');
  hint.style.cssText = 'font-size:12px;color:var(--muted);margin:10px 0 0;line-height:1.5;';
  hint.textContent =
    `Масштаб по трассе: [${viewMin.toFixed(1)} .. ${viewMax.toFixed(1)}] м. Кликните в бирюзовую область, чтобы пробурить скважину; оранжевый угол «пилы» (R_min) — самый перспективный провал.`;
  viewport.appendChild(hint);

  // Controls pane
  const nextCost = boreholePrice(
    snap.boreholes + 1,
    snap.keptD_j,
    order.W,
    snap.upgrades,
    snap.level,
  );
  const stats = document.createElement('div');
  stats.className = 'panel-box';
  stats.innerHTML = `
    <h3 class="pixel-h3">ДАННЫЕ ГЕОЛОГА</h3>
    <div class="stat-row"><span class="stat-label">Бюджет B_rem</span><span class="stat-val">${snap.B_rem.toFixed(1)} (F=${order.F})</span></div>
    <div class="stat-row"><span class="stat-label">Скважин пробурено</span><span class="stat-val">${snap.boreholes}</span></div>
    <div class="stat-row"><span class="stat-label">Следующая скважина</span><span class="stat-val">${nextCost.toFixed(1)} кр.</span></div>
    <div class="stat-row"><span class="stat-label">Крутизна L / Σ|D_j|</span><span class="stat-val">${order.L} / ${totalIntervalsWidth(snap.keptD_j).toFixed(1)}</span></div>
    <div class="stat-row"><span class="stat-label">Лучшая точка s_best</span><span class="stat-val" style="color:var(--ok);">${snap.s_best.toFixed(1)} м (f=${snap.f_best.toFixed(1)})</span></div>
    <div class="stat-row"><span class="stat-label">Нижняя оценка R_min</span><span class="stat-val">${bestIv ? bestIv.R.toFixed(1) : '—'}</span></div>
  `;
  controls.appendChild(stats);

  const zoomBtn = document.createElement('button');
  zoomBtn.className = 'btn';
  zoomBtn.textContent =
    zoomMode === 'focus' ? 'МАСШТАБ: ФОКУС {D_j} (ПОКАЗАТЬ 0..100)' : 'МАСШТАБ: ВСЯ ТРАССА (ФОКУС {D_j})';
  zoomBtn.addEventListener('click', () => {
    zoomMode = zoomMode === 'focus' ? 'full' : 'focus';
    viewport.innerHTML = '';
    controls.innerHTML = '';
    renderGeologist(snap, store, viewport, controls);
  });
  controls.appendChild(zoomBtn);

  if (snap.converged) {
    const convBanner = document.createElement('div');
    convBanner.className = 'panel-box';
    convBanner.style.borderColor = 'var(--ok)';
    convBanner.innerHTML = `
      <div class="pixel-h3" style="color:var(--ok);">АЛГОРИТМ СОШЁЛСЯ</div>
      <div style="font-size:12px;color:var(--cream);">R_min ≥ f_best − ε. Можно переходить к сборке террасы или добурить вручную.</div>
    `;
    controls.appendChild(convBanner);
  }

  const hintBtn = document.createElement('button');
  hintBtn.className = 'btn btn-teal';
  hintBtn.disabled = snap.B_rem < nextCost || snap.converged;
  hintBtn.textContent = `ШАГ ПО R_MIN (ОПТИМА) (-${nextCost.toFixed(1)})`;
  hintBtn.addEventListener('click', () => store.drillSolverHint());

  const finishBtn = document.createElement('button');
  finishBtn.className = 'btn btn-primary';
  finishBtn.disabled = snap.boreholes === 0;
  finishBtn.textContent = 'К СБОРКЕ ТЕРРАСЫ →';
  finishBtn.addEventListener('click', () => store.finishGeologist());

  controls.append(hintBtn, finishBtn);
}
