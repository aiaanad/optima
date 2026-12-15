import type { UiSnapshot } from '../../core';
import type { GameStore } from '../../state/store';

const SCREEN_TITLES: Record<UiSnapshot['screen'], string> = {
  WORKSHOP: 'МАСТЕРСКАЯ',
  ORDER_CARD: 'КОНТРАКТ',
  CARTOGRAPHER: '1. КАРТОГРАФ + ACO',
  PRUNE: 'ФИЛЬТР ТРАССЫ',
  GEOLOGIST: '2. ГЕОЛОГ (ПИЯВСКИЙ)',
  ANNEALING: '3. АРХИТЕКТОР (ОТЖИГ)',
  VALIDATION: 'ВАЛИДАЦИЯ',
  RESULT: 'ИТОГ ВЫЛАЗКИ',
};

export function renderTopbar(snap: UiSnapshot, store: GameStore): HTMLElement {
  const header = document.createElement('header');
  header.className = 'topbar';

  const left = document.createElement('div');
  left.className = 'brand-group';

  const title = document.createElement('span');
  title.className = 'brand-title';
  title.textContent = 'ОПТИМА // ТЕТИС-7';

  const ver = document.createElement('span');
  ver.className = 'badge';
  ver.textContent = `ОПТИМА ${snap.optimaVersion}`;

  const cred = document.createElement('span');
  cred.className = 'badge badge-gold';
  cred.textContent = `${snap.credits} КР.`;

  const stage = document.createElement('span');
  stage.className = 'badge';
  stage.textContent = SCREEN_TITLES[snap.screen];

  left.append(title, ver, cred, stage);

  const right = document.createElement('div');
  right.className = 'topbar-actions';

  const engBtn = document.createElement('button');
  engBtn.className = snap.engineeringMode ? 'btn btn-teal' : 'btn';
  engBtn.textContent = snap.engineeringMode ? 'ИНЖ. РЕЖИМ: ВКЛ' : 'ИНЖ. РЕЖИМ: ВЫКЛ';
  engBtn.addEventListener('click', () => store.toggleEngineeringMode());
  right.appendChild(engBtn);

  if (snap.screen !== 'WORKSHOP') {
    const backBtn = document.createElement('button');
    backBtn.className = 'btn';
    backBtn.textContent = 'МАСТЕРСКАЯ';
    backBtn.addEventListener('click', () => store.returnToWorkshop());
    right.appendChild(backBtn);
  }

  const hubLink = document.createElement('a');
  hubLink.className = 'btn';
  hubLink.href = '../';
  hubLink.style.textDecoration = 'none';
  hubLink.textContent = 'ВИТРИНА';
  right.appendChild(hubLink);

  header.append(left, right);
  return header;
}
