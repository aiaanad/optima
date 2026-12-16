import {
  BASE_CELL_SIZE,
  MAP_SIZE,
  isCellInZone,
  parseBaseCoords,
  rootCellId,
} from '../../core';
import type { UiSnapshot } from '../../core';

const SVG_NS = 'http://www.w3.org/2000/svg';

function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

export function buildCartographerSvg(
  snap: UiSnapshot,
  onCellClick: (cellId: string) => void,
): SVGSVGElement {
  const order = snap.activeOrder!;
  const size = 560;
  const pad = 22;
  const scale = (size - pad * 2) / MAP_SIZE;
  const svg = el('svg', { viewBox: `0 0 ${size} ${size}`, class: 'svg-stage' });

  // Zone band
  const zx = pad + order.zone.left * scale;
  const zw = (order.zone.right - order.zone.left) * scale;
  svg.appendChild(
    el('rect', {
      x: zx,
      y: pad,
      width: zw,
      height: MAP_SIZE * scale,
      fill: 'rgba(79, 216, 200, 0.05)',
      stroke: '#4fd8c8',
      'stroke-dasharray': '5 4',
      'stroke-opacity': 0.45,
    }),
  );
  const zLbl = el('text', {
    x: zx + zw / 2,
    y: pad - 6,
    'text-anchor': 'middle',
    fill: '#4fd8c8',
    'font-size': 9,
  });
  zLbl.textContent = `ЗОНА ЗАКАЗЧИКА (${order.zone.left}..${order.zone.right})`;
  svg.appendChild(zLbl);

  const viscousRootSet = new Set<string>();
  for (const c of snap.cells) {
    if (c.probed && (c.drag ?? 1) > 1.5) {
      viscousRootSet.add(rootCellId(c.id));
    }
  }

  for (const cell of snap.cells) {
    const x = pad + cell.x0 * scale;
    const y = pad + cell.y0 * scale;
    const w = (cell.x1 - cell.x0) * scale;
    const h = (cell.y1 - cell.y0) * scale;
    const isSource = rootCellId(cell.id) === rootCellId(order.sourceCellId);
    const isPad = cell.id === snap.padCellId;
    const isSelected = snap.selectedCellIds.includes(cell.id);
    const inZone = isCellInZone(cell, order.zone);
    const knownRock = cell.probed && cell.rock;
    const isViscous = cell.probed && (cell.drag ?? 1) > 1.5;
    const minG = cell.suitability;
    const maxG = cell.maxSuitability ?? minG;

    let fill = '#24201d';
    if (knownRock) fill = '#3b211f';
    else if (cell.probed && minG !== null) {
      if (!cell.subRock && minG >= order.g0) fill = '#1b3a34';
      else if (isViscous) fill = '#352818';
      else if (maxG !== null && maxG >= order.g0) fill = '#2c2b22';
      else fill = '#33231d';
    } else if (inZone) {
      fill = '#2a2521';
    }

    const g = document.createElementNS(SVG_NS, 'g');
    g.style.cursor = knownRock ? 'not-allowed' : 'pointer';

    const rect = el('rect', {
      x: x + 1,
      y: y + 1,
      width: Math.max(2, w - 2),
      height: Math.max(2, h - 2),
      fill,
      stroke: isPad
        ? '#d4b45c'
        : isSelected
          ? '#ffb347'
          : isSource
            ? '#4fd8c8'
            : knownRock
              ? '#e26d5c'
              : cell.subRock
                ? '#d98a4e'
                : '#4a3f38',
      'stroke-width': isPad || isSelected || isSource ? 2.5 : 1,
    });
    if (isSelected) rect.setAttribute('stroke-dasharray', '4 2');
    g.appendChild(rect);

    const cx = x + w / 2;
    const cy = y + h / 2;
    if (knownRock) {
      const rockPoly = el('polygon', {
        points: `${cx},${cy - 8} ${cx + 8},${cy + 6} ${cx - 8},${cy + 6}`,
        fill: '#e26d5c',
        opacity: 0.9,
      });
      g.appendChild(rockPoly);
    } else if (cell.probed && minG !== null) {
      const hasRange = maxG !== null && Math.round(maxG) !== Math.round(minG);
      const valText = hasRange
        ? `${Math.round(minG)}..${Math.round(maxG)}`
        : String(Math.round(minG));
      const gTxt = el('text', {
        x: cx,
        y: cy + 4,
        'text-anchor': 'middle',
        fill: !cell.subRock && minG >= order.g0 ? '#78e89a' : maxG !== null && maxG >= order.g0 ? '#ffb347' : '#e8ddc4',
        'font-size': w > 42 ? (hasRange ? 10 : 12) : w > 24 ? (hasRange ? 8 : 9) : 7,
        'font-weight': 'bold',
      });
      gTxt.textContent = valText;
      g.appendChild(gTxt);

      if (cell.subRock && w > 20) {
        const warn = el('text', {
          x: x + 5,
          y: y + 12,
          fill: '#e26d5c',
          'font-size': w > 35 ? 9 : 7,
          'font-weight': 'bold',
        });
        warn.textContent = '▲?';
        g.appendChild(warn);
      }

      if (isViscous && w > 22) {
        const bog = el('text', {
          x: x + w - 5,
          y: y + h - 5,
          'text-anchor': 'end',
          fill: '#ffb347',
          'font-size': w > 35 ? 11 : 8,
          'font-weight': 'bold',
        });
        bog.textContent = '~';
        g.appendChild(bog);
      }

      if (cell.hazardCount !== null && w > 28) {
        const hz = el('text', {
          x: x + w - 5,
          y: y + 12,
          'text-anchor': 'end',
          fill: cell.hazardCount === 0 ? '#78e89a' : '#e26d5c',
          'font-size': 9,
          'font-weight': 'bold',
        });
        hz.textContent = cell.hazardCount === 0 ? '!0' : `!${cell.hazardCount}`;
        g.appendChild(hz);
      }
    } else if (w > 28) {
      const q = el('text', {
        x: cx,
        y: cy + 4,
        'text-anchor': 'middle',
        fill: '#7c6b5f',
        'font-size': w > 40 ? 12 : 9,
      });
      q.textContent = '?';
      g.appendChild(q);
    }

    if (isSource) {
      const drop = el('path', {
        d: `M${x + 10},${y + 5} C${x + 14},${y + 10} ${x + 14},${y + 15} ${x + 10},${y + 15} C${x + 6},${y + 15} ${x + 6},${y + 10} ${x + 10},${y + 5} Z`,
        fill: '#4fd8c8',
      });
      g.appendChild(drop);
      const sLbl = el('text', {
        x: x + 17,
        y: y + 14,
        fill: '#4fd8c8',
        'font-size': 10,
        'font-weight': 'bold',
      });
      sLbl.textContent = 'S';
      g.appendChild(sLbl);
    }

    if (isPad) {
      const pLbl = el('text', {
        x: x + 5,
        y: y + h - 5,
        fill: '#d4b45c',
        'font-size': 10,
        'font-weight': 'bold',
      });
      pLbl.textContent = 'P★';
      g.appendChild(pLbl);
    }

    g.addEventListener('click', () => onCellClick(cell.id));
    svg.appendChild(g);
  }

  // ACO pheromone edges + directional water pipeline + beacons
  if (snap.aco) {
    for (const edge of snap.aco.edges) {
      if (edge.pheromone <= 0.85) continue;
      const a = parseBaseCoords(edge.from);
      const b = parseBaseCoords(edge.to);
      const line = el('line', {
        x1: pad + (a.col + 0.5) * BASE_CELL_SIZE * scale,
        y1: pad + (a.row + 0.5) * BASE_CELL_SIZE * scale,
        x2: pad + (b.col + 0.5) * BASE_CELL_SIZE * scale,
        y2: pad + (b.row + 0.5) * BASE_CELL_SIZE * scale,
        stroke: '#ffb347',
        'stroke-opacity': Math.min(0.65, edge.pheromone / 8),
        'stroke-width': Math.min(4, 0.8 + edge.pheromone * 0.45),
      });
      line.style.pointerEvents = 'none';
      svg.appendChild(line);
    }

    if (snap.aco.bestPathPoints.length >= 2) {
      const pts = snap.aco.bestPathPoints
        .map((p) => `${pad + p.x * scale},${pad + p.y * scale}`)
        .join(' ');
      const casing = el('polyline', {
        points: pts,
        fill: 'none',
        stroke: '#0d2220',
        'stroke-width': 7.5,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      });
      casing.style.pointerEvents = 'none';
      svg.appendChild(casing);

      const pipeColor = snap.aco.pipeSurcharge > 0 ? '#e26d5c' : '#4fd8c8';
      const pipe = el('polyline', {
        points: pts,
        fill: 'none',
        stroke: pipeColor,
        'stroke-width': 3.5,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      });
      pipe.style.pointerEvents = 'none';
      svg.appendChild(pipe);

      // Flow chevrons pointing S -> P★
      for (let i = 0; i < snap.aco.bestPathPoints.length - 1; i += 1) {
        const p1 = snap.aco.bestPathPoints[i]!;
        const p2 = snap.aco.bestPathPoints[i + 1]!;
        const idA = snap.aco.bestPathIds[i];
        const idB = snap.aco.bestPathIds[i + 1];
        const touchesBog =
          (idA && viscousRootSet.has(rootCellId(idA))) ||
          (idB && viscousRootSet.has(rootCellId(idB)));
        const mx = pad + ((p1.x + p2.x) / 2) * scale;
        const my = pad + ((p1.y + p2.y) / 2) * scale;
        const angle = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
        const chev = el('polygon', {
          points: '-4,-3 4,0 -4,3',
          fill: touchesBog ? '#ffb347' : '#e8ddc4',
          transform: `translate(${mx.toFixed(1)}, ${my.toFixed(1)}) rotate(${angle.toFixed(1)})`,
        });
        chev.style.pointerEvents = 'none';
        svg.appendChild(chev);
      }
    }

    snap.aco.beacons.forEach((beaconId, idx) => {
      const coords = parseBaseCoords(beaconId);
      const bx = pad + (coords.col + 0.5) * BASE_CELL_SIZE * scale;
      const by = pad + (coords.row + 0.5) * BASE_CELL_SIZE * scale;
      const ring = el('circle', {
        cx: bx,
        cy: by,
        r: 11,
        fill: 'none',
        stroke: '#ffb347',
        'stroke-width': 1.5,
        'stroke-dasharray': '3 2',
      });
      ring.style.pointerEvents = 'none';
      const dot = el('circle', {
        cx: bx,
        cy: by,
        r: 6,
        fill: '#ffb347',
        stroke: '#171413',
        'stroke-width': 1.5,
      });
      dot.style.pointerEvents = 'none';
      const lbl = el('text', {
        x: bx,
        y: by - 13,
        'text-anchor': 'middle',
        fill: '#ffb347',
        'font-size': 9,
        'font-weight': 'bold',
      });
      lbl.textContent = `М${idx + 1}`;
      lbl.style.pointerEvents = 'none';
      svg.append(ring, dot, lbl);
    });
  }

  return svg;
}
