export const ink = '090e1b',
  shadow = '142437',
  iron = '405362',
  steel = '718387',
  gold = 'db9350',
  light = 'ffdb89';
export const R = (x: number, y: number, w: number, h: number, c: string) =>
  `<path fill="#${c}" d="M${x} ${y}h${w}v${h}h-${w}z"/>`;
export const G = (x: number, y: number, s: string, cls = '') =>
  `<g transform="translate(${x} ${y})" ><g class="${cls}">${s}</g></g>`;
export const rows = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join('');
export function box(x: number, y: number, w: number, h: number, c: string, l: string, d = ink) {
  return (
    R(x, y, w, h, d) +
    R(x + 1, y + 1, w - 2, h - 2, c) +
    R(x + 2, y + 1, w - 4, 1, l) +
    R(x + 1, y + 2, 1, h - 5, l)
  );
}
export function shape(c: string, path: string) {
  return `<path fill="#${c}" d="${path}z"/>`;
}
export function cable(points: number[][], color: string, w = 1) {
  return `<polyline points="${points.map((v) => v.join(',')).join(' ')}" fill="none" stroke="#${color}" stroke-width="${w}"/>`;
}
export const leaf = (x: number, y: number) =>
  G(
    x,
    y,
    R(0, -12, 1, 13, '448769') +
      shape('7bba69', 'M0 -3H-4V-5H-7V-9H-3V-8H-1V-6H0') +
      shape('a4d875', 'M1 -8H4V-9H7V-11H9V-15H5V-14H3V-12H1') +
      R(3, -12, 3, 1, 'd7f293'),
  );
export const spark = G(
  0,
  0,
  R(-8, 0, 17, 1, 'ff993d') +
    R(0, -9, 1, 18, 'ff993d') +
    R(-2, -3, 5, 7, 'ffc051') +
    R(-3, -2, 7, 5, 'ffd35b') +
    R(-1, -1, 3, 3, 'fff5ca') +
    R(-5, -6, 2, 2, light) +
    R(6, -4, 2, 1, gold) +
    R(3, 5, 1, 2, gold),
  'spark',
);
export const drop =
  shape('62e8f4', 'M0 0h2v3h1v2h1v4h-1v1h-4v-1h-1V5h1V3h1') + R(0, 5, 1, 3, 'ffffff');
