import { lowerAt } from './algorithms.js';
import { formatNumber } from './format.js';

// Холст только отображает состояние; все решения доступны обычными HTML-кнопками.
function context(canvas) {
  if (!canvas) return null;
  const dpr = Math.min(canvas.ownerDocument.defaultView.devicePixelRatio || 1, 2),
    rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(dpr, dpr);
  ctx.font = '11px ui-monospace, monospace';
  return { ctx, width: rect.width, height: rect.height };
}
export function drawGeo(canvas, session, reveal) {
  const view = context(canvas);
  if (!view) return;
  const { ctx, width, height } = view,
    { geo, task } = session;
  const hints = reveal || (session.mode === 'training' && session.steps >= 1);
  const values = geo.samples.map((p) => p.f);
  if (reveal) values.push(...task.terrain.knots.map((p) => p.f));
  if (hints) values.push(geo.lower);
  const low = Math.min(0, ...values) - 1;
  const high = Math.max(...values) + 3;
  const left = 48,
    right = width - 20,
    top = 28,
    bottom = height - 36;
  const toCanvasX = (x) => left + (x / 10) * (right - left),
    toCanvasY = (y) => bottom - ((y - low) / (high - low)) * (bottom - top);
  ctx.fillStyle = '#172019';
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i <= 5; i++) {
    const y = top + ((bottom - top) * i) / 5;
    ctx.strokeStyle = '#2d392e';
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.fillStyle = '#9da997';
    ctx.fillText(formatNumber(high - ((high - low) * i) / 5, 1), 4, y + 4);
  }
  ctx.fillStyle = '#a9b5a2';
  for (let x = 0; x <= 10; x += 2) ctx.fillText(String(x), toCanvasX(x) - 3, height - 14);
  ctx.fillText('МДж', 7, 16);
  ctx.fillText('км', right - 14, height - 14);
  function line(fn, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let p = 0; p <= 500; p++) {
      const x = p / 50,
        y = toCanvasY(fn(x));
      if (p === 0) ctx.moveTo(toCanvasX(x), y);
      else ctx.lineTo(toCanvasX(x), y);
    }
    ctx.stroke();
  }
  if (reveal) {
    line(task.terrain.evaluate, '#b1aa8d');
  }
  if (hints) line((x) => lowerAt(geo.samples, task.terrain.L, x), '#9ed6ba');
  ctx.strokeStyle = '#f2bb69';
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.moveTo(left, toCanvasY(geo.best.f));
  ctx.lineTo(right, toCanvasY(geo.best.f));
  ctx.stroke();
  ctx.setLineDash([]);
  for (const p of geo.samples) {
    ctx.fillStyle = '#f2bb69';
    ctx.beginPath();
    ctx.arc(toCanvasX(p.x), toCanvasY(p.f), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const chosenWell = session.phase === 'geo' ? session.proposedWell : session.well;
  ctx.strokeStyle = '#9ed6ba';
  ctx.strokeRect(toCanvasX(chosenWell.x) - 7, toCanvasY(chosenWell.f) - 7, 14, 14);
  if (reveal) {
    const p = task.terrain.minimum;
    ctx.strokeStyle = '#f2bb69';
    ctx.strokeRect(toCanvasX(p.x) - 6, toCanvasY(p.f) - 6, 12, 12);
  }
}
// На рабочей карте у каждой оставленной области свой масштаб: клетки не исчезают
// после нескольких уточнений. В итоговом разборе показываем всю планету целиком.
function drawRegions(view, session) {
  const { ctx, width, height } = view;
  const columns = Math.min(2, session.regions.length);
  const rows = Math.ceil(session.regions.length / columns);
  const panelWidth = width / columns;
  const panelHeight = height / rows;
  ctx.fillStyle = '#101811';
  ctx.fillRect(0, 0, width, height);

  session.regions.forEach((region, index) => {
    const left = (index % columns) * panelWidth + 12;
    const top = Math.floor(index / columns) * panelHeight + 36;
    const plotWidth = panelWidth - 24;
    const plotHeight = panelHeight - 48;
    const toX = (x) => left + ((x - region.x0) / (region.x1 - region.x0)) * plotWidth;
    const toY = (y) => top + ((y - region.y0) / (region.y1 - region.y0)) * plotHeight;
    ctx.fillStyle = '#a9b5a2';
    ctx.fillText(
      `Область ${index + 1} · x ${formatNumber(region.x0, 2)}–${formatNumber(region.x1, 2)}`,
      left,
      top - 19,
    );
    ctx.fillText(`y ${formatNumber(region.y0, 2)}–${formatNumber(region.y1, 2)} км`, left, top - 5);

    for (const cell of session.cells.filter((cell) => cell.regionIndex === index)) {
      const x = toX(cell.x0),
        y = toY(cell.y0);
      const cellWidth = toX(cell.x1) - x,
        cellHeight = toY(cell.y1) - y;
      const selected = session.selected.includes(cell.id);
      ctx.fillStyle = selected ? '#33553e' : '#26392a';
      ctx.fillRect(x, y, cellWidth, cellHeight);
      ctx.strokeStyle = selected ? '#9ed6ba' : '#56654d';
      ctx.lineWidth = selected ? 2 : 1;
      ctx.strokeRect(x, y, cellWidth, cellHeight);
      ctx.fillStyle = '#efe8d4';
      ctx.textAlign = 'center';
      ctx.fillText(String(cell.id + 1), x + cellWidth / 2, y + cellHeight / 2 + 4);
      ctx.textAlign = 'left';
    }
  });
}

export function drawGrid(canvas, session, reveal) {
  const view = context(canvas);
  if (!view) return;
  if (!reveal) {
    drawRegions(view, session);
    return;
  }
  const { ctx, width, height } = view,
    { cells, supplyMap } = session;
  const left = 35,
    top = 18,
    right = width - 20,
    bottom = height - 30;
  const toCanvasX = (x) => left + (x / 10) * (right - left),
    toCanvasY = (y) => top + (y / 10) * (bottom - top);
  ctx.fillStyle = '#101811';
  ctx.fillRect(0, 0, width, height);
  if (reveal)
    for (let y = 0; y < 50; y++)
      for (let x = 0; x < 50; x++) {
        const f = supplyMap.evaluate((x + 0.5) / 5, (y + 0.5) / 5);
        const level =
          (f - supplyMap.minimum.f) / Math.max(1, supplyMap.maximum - supplyMap.minimum);
        ctx.fillStyle = `hsl(${120 - level * 100} 22% ${42 - level * 25}%)`;
        ctx.fillRect(
          toCanvasX(x / 5),
          toCanvasY(y / 5),
          (right - left) / 50 + 1,
          (bottom - top) / 50 + 1,
        );
      }
  for (const cell of cells) {
    ctx.strokeStyle = '#56654d';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      toCanvasX(cell.x0),
      toCanvasY(cell.y0),
      toCanvasX(cell.x1) - toCanvasX(cell.x0),
      toCanvasY(cell.y1) - toCanvasY(cell.y0),
    );
  }
  ctx.fillStyle = '#a9b5a2';
  for (let i = 0; i <= 10; i += 2) {
    ctx.fillText(String(i), toCanvasX(i) - 4, height - 9);
    ctx.fillText(String(i), 8, toCanvasY(i) + 4);
  }
  if (reveal) {
    const p = supplyMap.minimum;
    ctx.strokeStyle = '#f2bb69';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(toCanvasX(p.x) - 7, toCanvasY(p.y));
    ctx.lineTo(toCanvasX(p.x) + 7, toCanvasY(p.y));
    ctx.moveTo(toCanvasX(p.x), toCanvasY(p.y) - 7);
    ctx.lineTo(toCanvasX(p.x), toCanvasY(p.y) + 7);
    ctx.stroke();
    drawPipe(ctx, session.well, session.gridBest, toCanvasX, toCanvasY);
    const b = session.gridBest;
    ctx.strokeStyle = '#fff3d4';
    ctx.beginPath();
    ctx.arc(toCanvasX(b.x), toCanvasY(b.y), 6, 0, Math.PI * 2);
    ctx.stroke();
  }
}
export function drawHero(canvas) {
  const view = context(canvas);
  if (!view) return;
  const { ctx, width, height } = view;
  ctx.fillStyle = '#202e24';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#f2bb69';
  ctx.beginPath();
  ctx.arc(width * 0.72, height * 0.3, 30, 0, Math.PI * 2);
  ctx.fill();
  for (let layer = 0; layer < 4; layer++) {
    ctx.fillStyle = ['#354031', '#57563a', '#8e7045', '#b68a50'][layer];
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 4)
      ctx.lineTo(x, height * 0.55 + layer * 25 + Math.sin((x / width) * 7 + layer) * 25);
    ctx.lineTo(width, height);
    ctx.fill();
  }
  const x = width * 0.29,
    y = height * 0.58;
  ctx.fillStyle = '#151f18';
  ctx.fillRect(x, y, 46, 24);
  ctx.fillRect(x + 8, y - 18, 5, 18);
  ctx.fillStyle = '#9ed6ba';
  ctx.fillRect(x + 28, y + 5, 10, 5);
  ctx.strokeStyle = '#c2b68a';
  ctx.beginPath();
  ctx.moveTo(x, y + 24);
  ctx.lineTo(x - 9, y + 33);
  ctx.moveTo(x + 46, y + 24);
  ctx.lineTo(x + 55, y + 33);
  ctx.stroke();
  ctx.fillStyle = '#efe8d4';
  ctx.fillText('ТЕТИС-7 / 4109', 18, 25);
  ctx.fillText('МОДЕЛЬ ТРЕБУЕТ НОВЫХ ДАННЫХ', 18, height - 18);
}

function drawPipe(ctx, well, site, toX, toY) {
  ctx.fillStyle = '#9ed6ba';
  ctx.fillRect(toX(well.x) - 5, toY(0) - 5, 10, 10);
  if (!site) return;
  ctx.strokeStyle = '#f2bb69';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(toX(well.x), toY(0));
  ctx.lineTo(toX(site.x), toY(0));
  ctx.lineTo(toX(site.x), toY(site.y));
  ctx.stroke();
  ctx.fillStyle = '#efe8d4';
  ctx.beginPath();
  ctx.arc(toX(site.x), toY(site.y), 4, 0, 2 * Math.PI);
  ctx.fill();
}

export function drawConnection(canvas, session) {
  const view = context(canvas);
  if (!view) return;
  const { ctx, width, height } = view;
  const toX = (x) => 18 + (x / 10) * (width - 36);
  const toY = (y) => 24 + (y / 10) * (height - 44);
  ctx.fillStyle = '#101811';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#364337';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 10; i += 2) {
    ctx.beginPath();
    ctx.moveTo(toX(i), toY(0));
    ctx.lineTo(toX(i), toY(10));
    ctx.moveTo(toX(0), toY(i));
    ctx.lineTo(toX(10), toY(i));
    ctx.stroke();
  }
  const preview = session.cells.find((cell) => session.selected.includes(cell.id));
  drawPipe(ctx, session.well, preview, toX, toY);
  ctx.fillStyle = '#a9b5a2';
  ctx.fillText(`Скважина x = ${formatNumber(session.well.x, 3)} км`, 10, 13);
  if (preview)
    ctx.fillText(
      `Клетка ${preview.id + 1} · труба ${formatNumber(preview.pipeLength, 3)} км`,
      10,
      height - 5,
    );
}
