import { R, G, box, rows, leaf, steel, ink, light, gold, iron, shape } from './pixels';
import type { ModuleType } from '../../../prototype/src/core/types';
export function icon(type: ModuleType) {
  const glass =
    shape('67c1b2', 'M3 19V9h2V6h3V4h8v2h3v3h2v10') +
    R(6, 7, 2, 6, 'c8ebcc') +
    R(11, 4, 2, 14, '356b6c') +
    R(4, 11, 16, 1, iron);
  const icons = {
    GREENHOUSE:
      glass +
      R(4, 16, 16, 3, '4c875b') +
      rows(3, (i) => R(5 + 5 * i, 13 + (i % 2), 3, 4, 'a7df75')),
    SOLAR:
      box(3, 3, 18, 13, '355b99', '9ebacf') +
      rows(3, (i) => R(7 + i * 5, 5, 1, 10, '6f9bd0')) +
      R(4, 9, 16, 1, '819bc7') +
      R(10, 16, 4, 5, steel),
    WINDBREAK:
      rows(3, (i) => box(3 + 6 * i, 2 + (i % 2) * 4, 6, 19 - (i % 2) * 4, '955034', gold)) +
      R(2, 12, 20, 3, steel),
    STORAGE:
      box(3, 7, 18, 14, '966034', light) +
      box(6, 3, 12, 6, iron, steel) +
      R(11, 10, 2, 8, light) +
      R(8, 13, 8, 2, light),
    DESALINATOR:
      rows(
        2,
        (i) => box(2 + i * 11, 5, 10, 15, '3b8890', '91dbd6') + R(4 + i * 11, 10, 6, 6, '67d6e0'),
      ) +
      box(6, 2, 12, 5, iron, steel) +
      R(6, 15, 12, 3, steel),
  };
  return `<svg aria-hidden="true" viewBox="0 0 24 24" shape-rendering="crispEdges">${icons[type] + box(1, 19, 22, 4, iron, steel)}</svg>`;
}
export function landscape(i: number, built = 5) {
  const stone = ['a15839', '5c4665', '3a3b51'][i]!;
  const bright = ['da934b', 'a86760', '575473'][i]!;
  const color = ['42798d', '3d506e', '282f50'][i]!;
  const sky =
    R(0, 0, 180, 69, color) +
    R(0, 28, 180, 10, bright) +
    R(0, 37, 180, 40, stone) +
    rows(13, (k) => R((k * 43 + 23) % 180, 4 + ((k * 13) % 21), 1, 1, 'e8d099')) +
    G(130 - i * 40, 6, R(2, 0, 13, 17, light) + R(0, 3, 17, 11, light) + R(5, 16, 18, 1, color)) +
    rows(11, (k) => {
      const h = 6 + ((k * 41 + i * 7) % 23);
      return G(
        k * 18 - 6,
        38 - h,
        R(0, 2, 20, h, stone) +
          R(4, 0, 12, 3, bright) +
          R(1, 4, 7, h - 3, bright) +
          R(3, 8, 2, h, stone),
      );
    });
  const city = rows(4, (k) => {
    const h = 5 + (((k + 1) * (i + 1) * 4) % 16);
    return G(
      8 + k * 41,
      46 - h,
      box(0, 4, 30, h + 6, '384854', '7e9190') +
        box(6, 0, 16, 6, '719499', 'aed4b0') +
        rows(3, (j) => R(5 + j * 7, 8, 4, 3, light)) +
        R(3, 14, 24, 2, iron) +
        R(9, 4, 8, 1, 'e7f4d0') +
        (i === 1
          ? R(24, -11, 2, 15, steel) + R(17, -9, 16, 2, light) + R(24, -14, 2, 9, light)
          : ''),
    );
  });
  return `<svg class="sky" viewBox="0 0 180 72" shape-rendering="crispEdges">${sky + city + R(0, 55, 180, 19, ink) + R(0, 59, 36 * built, 6, '2f747c') + rows(4 * built, (j) => R((j * 37) % 175, 59 + (j % 5), 5, 1, '67d6e0')) + rows(Math.floor((7 * built) / 5), (j) => leaf(7 + 26 * j, 57 + (j % 2) * 3)) + R(0, 67, 180, 5, iron)}</svg>`;
}
