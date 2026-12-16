import { MODULE_CATALOG } from '../../core';
import type { ModuleType, PlacedModule, TerraceLink } from '../../core';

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

function drawModuleArtwork(
  parent: SVGGElement,
  type: ModuleType,
  x: number,
  y: number,
  size: number,
  alive: boolean,
): void {
  const cx = x + size / 2;
  const cy = y + size / 2 - 4;
  if (type === 'GREENHOUSE') {
    const domeFill = alive ? '#1d4d31' : '#183827';
    parent.appendChild(
      el('path', {
        d: `M${cx - 22},${cy + 14} L${cx - 22},${cy - 4} A22,18 0 0,1 ${cx + 22},${cy - 4} L${cx + 22},${cy + 14} Z`,
        fill: domeFill,
        stroke: '#78e89a',
        'stroke-width': 2,
      }),
    );
    parent.appendChild(
      el('line', { x1: cx, y1: cy - 22, x2: cx, y2: cy + 14, stroke: '#4fd8c8', 'stroke-opacity': 0.55 }),
    );
    // Hydroponic sprouts inside dome
    for (const dx of [-10, 0, 10]) {
      parent.appendChild(
        el('path', {
          d: `M${cx + dx},${cy + 11} L${cx + dx},${cy + 1} M${cx + dx},${cy + 4} Q${cx + dx - 5},${cy - 2} ${cx + dx - 6},${cy + 3} M${cx + dx},${cy + 3} Q${cx + dx + 5},${cy - 3} ${cx + dx + 6},${cy + 2}`,
          fill: 'none',
          stroke: alive ? '#9ff5b6' : '#78e89a',
          'stroke-width': 1.8,
        }),
      );
    }
  } else if (type === 'DESALINATOR') {
    parent.appendChild(
      el('rect', {
        x: cx - 15,
        y: cy - 16,
        width: 30,
        height: 28,
        rx: 4,
        fill: '#143331',
        stroke: '#4fd8c8',
        'stroke-width': 2,
      }),
    );
    parent.appendChild(
      el('path', {
        d: `M${cx},${cy - 10} C${cx + 7},${cy - 1} ${cx + 7},${cy + 6} ${cx},${cy + 6} C${cx - 7},${cy + 6} ${cx - 7},${cy - 1} ${cx},${cy - 10} Z`,
        fill: '#4fd8c8',
      }),
    );
  } else if (type === 'SOLAR') {
    parent.appendChild(
      el('polygon', {
        points: `${cx - 20},${cy + 12} ${cx - 12},${cy - 12} ${cx + 20},${cy - 12} ${cx + 12},${cy + 12}`,
        fill: '#382a16',
        stroke: '#ffb347',
        'stroke-width': 2,
      }),
    );
    parent.appendChild(
      el('line', { x1: cx - 16, y1: cy, x2: cx + 16, y2: cy, stroke: '#ffb347', 'stroke-opacity': 0.6 }),
    );
    parent.appendChild(
      el('line', { x1: cx + 4, y1: cy - 12, x2: cx - 4, y2: cy + 12, stroke: '#ffb347', 'stroke-opacity': 0.6 }),
    );
  } else if (type === 'WINDBREAK') {
    for (const dy of [-10, 0, 10]) {
      parent.appendChild(
        el('line', {
          x1: cx - 14,
          y1: cy + dy - 6,
          x2: cx + 10,
          y2: cy + dy + 6,
          stroke: '#e8ddc4',
          'stroke-width': 2.5,
        }),
      );
    }
    parent.appendChild(
      el('path', {
        d: `M${cx - 22},${cy - 2} L${cx - 15},${cy - 2} M${cx - 22},${cy + 5} L${cx - 15},${cy + 5}`,
        stroke: '#4fd8c8',
        'stroke-width': 1.5,
      }),
    );
  } else {
    // STORAGE
    parent.appendChild(
      el('rect', {
        x: cx - 14,
        y: cy - 14,
        width: 28,
        height: 26,
        fill: '#2e2718',
        stroke: '#d4b45c',
        'stroke-width': 2,
      }),
    );
    for (const by of [-8, -1, 6]) {
      parent.appendChild(
        el('rect', {
          x: cx - 9,
          y: cy + by,
          width: 18,
          height: 4,
          fill: '#d4b45c',
        }),
      );
    }
  }
}

export interface TerraceSvgOptions {
  hotRatio?: number;
  alive?: boolean;
  selectedModuleId?: string | null;
  onTileClick?: (row: number, col: number, moduleId?: string) => void;
}

export function buildTerraceSvg(
  modules: PlacedModule[],
  inlet: { row: number; col: number },
  links: TerraceLink[],
  options: TerraceSvgOptions = {},
): SVGSVGElement {
  const padL = 36;
  const padT = 24;
  const cellPx = 80;
  const width = padL + cellPx * 5 + 16;
  const height = padT + cellPx * 5 + 16;
  const alive = Boolean(options.alive);
  const hotRatio = options.hotRatio ?? 0;

  const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, class: 'svg-stage' });

  // Wind indicator on left edge
  const windTxt = el('text', {
    x: 16,
    y: padT + cellPx * 2.5,
    fill: '#9c8f80',
    'font-size': 9,
    'text-anchor': 'middle',
    transform: `rotate(-90 16 ${padT + cellPx * 2.5})`,
  });
  windTxt.textContent = 'ВЕТЕР →';
  svg.appendChild(windTxt);

  // Incoming pipe stub feeding inlet cell
  const inY = padT + inlet.row * cellPx + cellPx / 2;
  svg.appendChild(
    el('line', {
      x1: 6,
      y1: inY,
      x2: padL + 4,
      y2: inY,
      stroke: '#4fd8c8',
      'stroke-width': 6,
    }),
  );

  // 5x5 grid tiles
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 5; c += 1) {
      const x = padL + c * cellPx;
      const y = padT + r * cellPx;
      const isInlet = r === inlet.row && c === inlet.col;
      const mod = modules.find((m) => m.row === r && m.col === c);
      const isSelected = Boolean(mod && options.selectedModuleId === mod.id);

      const g = document.createElementNS(SVG_NS, 'g');
      if (!isInlet && options.onTileClick) {
        g.style.cursor = 'pointer';
        g.addEventListener('click', () => options.onTileClick?.(r, c, mod?.id));
      }

      const strokeColor = isInlet
        ? '#4fd8c8'
        : isSelected
          ? '#ffffff'
          : mod?.locked
            ? '#78e89a'
            : mod
              ? alive
                ? '#78e89a'
                : `rgba(255, 179, 71, ${0.4 + hotRatio * 0.5})`
              : options.selectedModuleId
                ? '#6e5d52'
                : '#38302b';

      const rectAttrs: Record<string, string | number> = {
        x: x + 2,
        y: y + 2,
        width: cellPx - 4,
        height: cellPx - 4,
        fill: isInlet
          ? '#132c29'
          : isSelected
            ? '#33291e'
            : mod
              ? alive
                ? '#192a20'
                : '#24201d'
              : '#151210',
        stroke: strokeColor,
        'stroke-width': isInlet || isSelected || mod?.locked ? 2.5 : 1.5,
      };
      if (isSelected) {
        rectAttrs['stroke-dasharray'] = '5 3';
      }
      g.appendChild(el('rect', rectAttrs));

      if (isInlet) {
        g.appendChild(
          el('circle', {
            cx: x + cellPx / 2,
            cy: y + cellPx / 2 - 4,
            r: 14,
            fill: '#18423e',
            stroke: '#4fd8c8',
            'stroke-width': 2.5,
          }),
        );
        const lbl = el('text', {
          x: x + cellPx / 2,
          y: y + cellPx - 10,
          'text-anchor': 'middle',
          fill: '#4fd8c8',
          'font-size': 9,
          'font-weight': 'bold',
        });
        lbl.textContent = 'ТРУБА →';
        g.appendChild(lbl);
      } else if (mod) {
        drawModuleArtwork(g, mod.type, x, y, cellPx, alive);
        const meta = MODULE_CATALOG[mod.type];
        const lbl = el('text', {
          x: x + cellPx / 2,
          y: y + cellPx - 8,
          'text-anchor': 'middle',
          fill: '#e8ddc4',
          'font-size': 9,
          'font-weight': 'bold',
        });
        lbl.textContent = meta.short;
        g.appendChild(lbl);

        if (mod.locked) {
          const lock = el('text', {
            x: x + cellPx - 8,
            y: y + 14,
            'text-anchor': 'end',
            fill: '#78e89a',
            'font-size': 9,
            'font-weight': 'bold',
          });
          lock.textContent = 'LOCK';
          g.appendChild(lock);
        }
      } else {
        const dot = el('text', {
          x: x + cellPx / 2,
          y: y + cellPx / 2 + 4,
          'text-anchor': 'middle',
          fill: '#3f3630',
          'font-size': 12,
        });
        dot.textContent = '+';
        g.appendChild(dot);
      }

      svg.appendChild(g);
    }
  }

  // Synergy & conflict connection overlays
  for (const link of links) {
    const x1 = padL + (link.from.col + 0.5) * cellPx;
    const y1 = padT + (link.from.row + 0.5) * cellPx;
    const x2 = padL + (link.to.col + 0.5) * cellPx;
    const y2 = padT + (link.to.row + 0.5) * cellPx;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;

    const color =
      link.kind === 'conflict' ? '#e26d5c' : link.kind === 'pipe' ? '#4fd8c8' : '#78e89a';

    const beam = el('line', {
      x1,
      y1,
      x2,
      y2,
      stroke: color,
      'stroke-width': link.kind === 'pipe' ? 4 : 2.5,
      'stroke-dasharray': link.kind === 'conflict' ? '4 3' : link.kind === 'synergy' ? '6 3' : 'none',
    });
    beam.style.pointerEvents = 'none';
    svg.appendChild(beam);

    const badge = el('rect', {
      x: mx - 16,
      y: my - 9,
      width: 32,
      height: 16,
      fill: '#171413',
      stroke: color,
      'stroke-width': 1,
    });
    badge.style.pointerEvents = 'none';
    const bTxt = el('text', {
      x: mx,
      y: my + 3,
      'text-anchor': 'middle',
      fill: color,
      'font-size': 9,
      'font-weight': 'bold',
    });
    bTxt.textContent = link.delta > 0 ? `+${link.delta}` : String(link.delta);
    bTxt.style.pointerEvents = 'none';
    svg.append(badge, bTxt);
  }

  return svg;
}
