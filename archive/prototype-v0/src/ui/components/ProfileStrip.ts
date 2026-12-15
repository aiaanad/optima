import { g } from '../../core';
import type { GameState } from '../../core';

export type StripMode = 'map' | 'geo';

function scaleX(x: number, width: number): number {
  return (x / width) * 100;
}

function scaleY(value: number, minimum: number, maximum: number): number {
  const range = maximum - minimum || 1;
  return 22 - ((value - minimum) / range) * 18;
}

export function profileStrip(s: GameState, mode: StripMode): string {
  const order = s.order;
  if (order === null) {
    return '<svg class="profile-svg" viewBox="0 0 100 25" preserveAspectRatio="none" height="150px" role="img"></svg>';
  }

  const zoneX = scaleX(order.zone.left, order.W);
  const zoneWidth = scaleX(order.zone.right - order.zone.left, order.W);
  const parts = [
    '<svg class="profile-svg" viewBox="0 0 100 25" preserveAspectRatio="none" height="150px" role="img" aria-label="Полоса профиля">',
    `<rect x="${zoneX}" y="0" width="${zoneWidth}" height="25" fill="var(--color-mint-sage)" opacity="0.18"/>`,
  ];

  if (mode === 'map') {
    const points = Array.from({ length: 129 }, (_, index) => {
      const x = (index * order.W) / 128;
      const command = index === 0 ? 'M' : 'L';
      return `${command}${scaleX(x, order.W)},${scaleY(g(x, order.W, order.phi), 0, 100)}`;
    }).join(' ');
    parts.push(
      `<path d="${points}" fill="none" stroke="var(--color-deep-indigo)" stroke-width="0.45"/>`,
      `<line x1="0" y1="${scaleY(order.g0, 0, 100)}" x2="100" y2="${scaleY(order.g0, 0, 100)}" stroke="var(--color-burnt-orange)" stroke-width="0.25" stroke-dasharray="1 1"/>`,
    );
    for (const cell of s.activeCells) {
      parts.push(
        `<rect x="${scaleX(cell.x0, order.W)}" y="16" width="${scaleX(cell.x1 - cell.x0, order.W)}" height="8" fill="var(--color-deep-indigo)" opacity="0.35"/>`,
      );
    }
    for (const interval of s.D_j) {
      parts.push(
        `<rect x="${scaleX(interval.x0, order.W)}" y="12" width="${scaleX(interval.x1 - interval.x0, order.W)}" height="2" fill="var(--color-burnt-orange)"/>`,
      );
    }
  } else {
    const values = order.f_control_points.map((point) => point.y);
    const minimum = Math.min(...values);
    const maximum = Math.max(...values);
    const points = order.f_control_points
      .map((point, index) => {
        const command = index === 0 ? 'M' : 'L';
        return `${command}${scaleX(point.x, order.W)},${scaleY(point.y, minimum, maximum)}`;
      })
      .join(' ');
    parts.push(`<path d="${points}" fill="none" stroke="var(--color-deep-indigo)" stroke-width="0.55"/>`);
    for (const interval of s.keptD_j) {
      parts.push(
        `<rect x="${scaleX(interval.x0, order.W)}" y="20" width="${scaleX(interval.x1 - interval.x0, order.W)}" height="4" fill="var(--color-mint-sage)" opacity="0.65"/>`,
      );
    }
    for (const point of s.known) {
      const x = scaleX(point.x, order.W);
      const y = scaleY(point.y, minimum, maximum);
      parts.push(
        `<line x1="${x}" y1="2" x2="${x}" y2="23" stroke="var(--color-burnt-orange)" stroke-width="0.3"/>`,
        `<circle cx="${x}" cy="${y}" r="0.8" fill="var(--color-burnt-orange)"/>`,
      );
    }
  }

  parts.push('</svg>');
  return parts.join('');
}
