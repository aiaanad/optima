export function btn(key: string, label: string, cls = '', off = false, attrs = '') {
  return `<button type="button" data-do="${key}" class="${cls}" ${off ? 'disabled' : ''} ${attrs}>${label}</button>`;
}
export const num = (x: number) => x.toFixed(2).replace('.', ',');
export const percent = (x: number) => Number((x * 100).toFixed(2)).toLocaleString('ru') + '%';
export const pad = (id: number) => String(id).padStart(2, '0');
export const line = (label: string, value: string | number) =>
  `<div class="line"><span>${label}</span><b>${value}</b></div>`;
