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
    <p style="font-size:13px;line-height:1.6;margin:0 0 14px;">${order.brief}</p>
    <div class="stat-row"><span class="stat-label">Операционный бюджет (B)</span><span class="stat-val">${order.B}</span></div>
    <div class="stat-row"><span class="stat-label">Резерв на монтаж (F)</span><span class="stat-val">${order.F}</span></div>
    <div class="stat-row"><span class="stat-label">Награда за успех (R)</span><span class="stat-val" style="color:var(--gold);">${order.R_fixed} + 50% экономии</span></div>
    <div class="stat-row"><span class="stat-label">Зона заказчика по X</span><span class="stat-val">[${order.zone.left}, ${order.zone.right}]</span></div>
    <div class="stat-row"><span class="stat-label">Мин. пригодность грунта (g0)</span><span class="stat-val">${order.g0}</span></div>
    <div class="stat-row"><span class="stat-label">Допуск точности (tol)</span><span class="stat-val">${Math.round(order.tol * 100)}%</span></div>
    <div class="stat-row"><span class="stat-label">Цель энергии террасы</span><span class="stat-val">E ≤ ${order.targetEnergy}</span></div>
    <div class="stat-row"><span class="stat-label">Модули террасы (${order.requiredModules.length})</span><span class="stat-val">${modNames}</span></div>
  `;
  viewport.appendChild(box);

  const note = document.createElement('div');
  note.className = 'panel-box';
  note.innerHTML = `
    <h3 class="pixel-h3">ПЛАН ВЫЛАЗКИ (3 ЭТАПА)</h3>
    <p style="font-size:12px;color:var(--muted);line-height:1.5;margin:0;">
      1. Картограф + ACO: изучите карту, сузьте до ${order.keepLimit} зон и проложите трубу.<br/>
      2. Геолог (Пиявский): найдите минимум стоимости опоры вдоль трубы.<br/>
      3. Архитектор (Отжиг): соберите эффективную террасу 5×5.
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
