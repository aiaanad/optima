export interface ButtonOptions {
  primary?: boolean;
  disabled?: boolean;
  type?: 'button' | 'submit';
}

export function button(
  label: string,
  onClick: () => void,
  opts: ButtonOptions = {},
): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = opts.type ?? 'button';
  element.className = opts.primary ? 'btn btn-primary' : 'btn';
  element.disabled = opts.disabled ?? false;
  element.textContent = label;
  element.addEventListener('click', onClick);
  return element;
}

export function row(...children: HTMLElement[]): HTMLElement {
  const element = document.createElement('div');
  element.className = 'row';
  element.append(...children);
  return element;
}

export function panel(title: string, ...children: HTMLElement[]): HTMLElement {
  const element = document.createElement('section');
  element.className = 'panel';
  const heading = document.createElement('h2');
  heading.textContent = title;
  element.append(heading, ...children);
  return element;
}
