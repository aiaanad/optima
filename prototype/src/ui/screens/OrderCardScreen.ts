import { MODULE_CATALOG } from '../../core';
import type { UiSnapshot } from '../../core';
import type { GameStore } from '../../state/store';

export function renderOrderCard(
  snap: UiSnapshot,
  store: GameStore,
  viewport: HTMLElement,
  controls: HTMLElement,
): void {
  const order = snap.activeOrder;
  if (!order) return;

  const box = document.createElement('section');
  box.className = 'panel-box';
  const modNames = order.requiredModules.map((m) => MODULE_CATALOG[m].title).join(', ');
  box.innerHTML = `
    <h2 class="pixel-h2">${order.title}</h2>
    <p style="font-size:13px;line-height:1.5;margin:0 0 12px;">${order.brief}</p>
    <div class="stat-row"><span class="stat-label">Бюджет на разведку</span><span class="stat-val">${order.B} кр.</span></div>
    <div class="stat-row"><span class="stat-label">Резерв на монтаж террасы</span><span class="stat-val">${order.F} кр.</span></div>
    <div class="stat-row"><span class="stat-label">Награда за успех</span><span class="stat-val" style="color:var(--gold);">${order.R_fixed} кр. + 50% экономии</span></div>
    <div class="stat-row"><span class="stat-label">Разрешённая полоса по X</span><span class="stat-val">[${order.zone.left}, ${order.zone.right}]</span></div>
    <div class="stat-row"><span class="stat-label">Мин. прочность грунта</span><span class="stat-val">${order.g0}</span></div>
    <div class="stat-row"><span class="stat-label">Допустимая погрешность опоры</span><span class="stat-val">${Math.round(order.tol * 100)}%</span></div>
    <div class="stat-row"><span class="stat-label">Целевая нагрузка террасы</span><span class="stat-val">≤ ${order.targetEnergy}</span></div>
    <div class="stat-row"><span class="stat-label">Блоки террасы (${order.requiredModules.length})</span><span class="stat-val">${modNames}</span></div>
  `;
  viewport.appendChild(box);

  const note = document.createElement('div');
  note.className = 'panel-box';
  note.innerHTML = `
    <h3 class="pixel-h3">ПЛАН ВЫЛАЗКИ (3 ЭТАПА)</h3>
    <p style="font-size:12px;color:var(--muted);line-height:1.45;margin:0;">
      1. Карта и водопровод: уточните лучшие клетки 2×2, выберите чистую площадку и проведите воду в обход топи.<br/>
      2. Поиск опоры: найдите самое дешёвое место под опору трубы.<br/>
      3. Сборка террасы: закрепите удачные блоки и плавно остудите схему.
    </p>
  `;
  controls.appendChild(note);

  const startBtn = document.createElement('button');
  startBtn.className = 'btn btn-primary';
  startBtn.textContent = 'НАЧАТЬ ВЫЛАЗКУ →';
  startBtn.addEventListener('click', () => store.startOrderExpedition());

  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn';
  cancelBtn.textContent = 'НАЗАД В МАСТЕРСКУЮ';
  cancelBtn.addEventListener('click', () => store.returnToWorkshop());

  controls.append(startBtn, cancelBtn);
}
