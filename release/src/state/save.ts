import { fresh, play, type Game } from './game';
export const key = 'optima.tethys.release.v1';
function checksum(data: string) {
  let h = 5381;
  for (const x of data) h = Math.imul(h, 33) ^ x.charCodeAt(0);
  return h;
}
export function encode(g: Game) {
  const data = JSON.stringify(g.steps);
  return JSON.stringify({ v: 1, data, hash: checksum(data) });
}
export function restore(raw: string | null) {
  const g = fresh();
  if (raw === null) return g;
  const { v, data, hash } = JSON.parse(raw);
  if (v !== 1 || typeof data !== 'string' || checksum(data) !== hash)
    throw Error('Повреждён журнал');
  const steps: unknown = JSON.parse(data);
  if (!Array.isArray(steps)) throw Error();
  for (const s of steps) {
    if (typeof s !== 'string' || !/^[a-z]+(:-?[0-9.]+)?$/.test(s)) throw Error();
    play(g, s);
  }
  return g;
}
export function load() {
  try {
    return { game: restore(localStorage.getItem(key)), error: '' };
  } catch {
    return { game: fresh(), error: 'Сохранение недоступно. Начата новая игра.' };
  }
}
export function save(g: Game) {
  try {
    localStorage.setItem(key, encode(g));
    return '';
  } catch {
    return 'Не удалось сохранить. Оставьте вкладку открытой.';
  }
}
