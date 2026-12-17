import { fresh, play, type Game } from './game';
export const key = 'optima.tethys.release.v1';
function checksum(data: string) {
  let h = 5381;
  for (const x of data) h = Math.imul(h, 33) ^ x.charCodeAt(0);
  return h;
}
export function encode(g: Game) {
  const data = JSON.stringify([g.legacySteps, g.steps]);
  return JSON.stringify({ v: 2, data, hash: checksum(data) });
}
export function restore(raw: string | null) {
  const g = fresh();
  if (raw === null) return g;
  const { v, data, hash } = JSON.parse(raw);
  if ((v !== 1 && v !== 2) || typeof data !== 'string' || checksum(data) !== hash)
    throw Error('Повреждён журнал');
  const payload: unknown = JSON.parse(data);
  if (!Array.isArray(payload)) throw Error();
  const [legacy, steps] = v === 1 ? [payload.length, payload] : payload;
  if (!Array.isArray(steps) || !Number.isInteger(legacy) || legacy < 0 || legacy > steps.length)
    throw Error('Неверная версия команд');
  g.legacySteps = legacy;
  for (const s of steps) {
    if (typeof s !== 'string' || !/^[a-zA-Z]+(:-?[0-9.]+)?$/.test(s)) throw Error();
    play(g, s === 'start' ? 'start:2' : s);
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
