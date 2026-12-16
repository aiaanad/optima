import {
  UPGRADE_DEFS,
  canBuyUpgrade,
  nextLevelThreshold,
  versionLabel,
} from '../../core';
import type { UiSnapshot } from '../../core';
import type { GameStore } from '../../state/store';

let workshopTab: 'orders' | 'terraces' = 'orders';

export function renderWorkshop(
  snap: UiSnapshot,
  store: GameStore,
  viewport: HTMLElement,
  controls: HTMLElement,
): void {
  const nextThreshold = nextLevelThreshold(snap.level);
  const prevThreshold = snap.level === 1 ? 0 : snap.level === 2 ? 200 : snap.level === 3 ? 500 : 900;
  const pct = nextThreshold
    ? Math.min(100, Math.round(((snap.xp - prevThreshold) / (nextThreshold - prevThreshold)) * 100))
    : 100;

  const profileBox = document.createElement('section');
  profileBox.className = 'panel-box';
  profileBox.style.flexShrink = '0';
  profileBox.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
      <h2 class="pixel-h2" style="margin:0;">ЯДРО ОПТИМЫ // ${versionLabel(snap.optimaVersion)}</h2>
      <span style="font-size:11px;color:var(--cream);">Ур. <strong>${snap.level}/4</strong> · XP: <strong>${snap.xp}${nextThreshold ? `/${nextThreshold}` : ' (МАКС)'}</strong></span>
    </div>
    <div style="margin-top:6px;height:8px;background:#120f0e;border:1px solid var(--border);">
      <div style="height:100%;width:${pct}%;background:var(--teal);"></div>
    </div>
  `;
  viewport.appendChild(profileBox);

  const tabRow = document.createElement('div');
  tabRow.className = 'tab-row';
  const ordTabBtn = document.createElement('button');
  ordTabBtn.className = workshopTab === 'orders' ? 'btn btn-primary' : 'btn';
  ordTabBtn.textContent = `КОНТРАКТЫ (${snap.availableOrders.length})`;
  ordTabBtn.addEventListener('click', () => {
    workshopTab = 'orders';
    viewport.innerHTML = '';
    controls.innerHTML = '';
    renderWorkshop(snap, store, viewport, controls);
  });

  const terTabBtn = document.createElement('button');
  terTabBtn.className = workshopTab === 'terraces' ? 'btn btn-teal' : 'btn';
  terTabBtn.textContent = `ОЖИВШИЕ ТЕРРАСЫ (${snap.completedTerraces.length})`;
  terTabBtn.addEventListener('click', () => {
    workshopTab = 'terraces';
    viewport.innerHTML = '';
    controls.innerHTML = '';
    renderWorkshop(snap, store, viewport, controls);
  });
  tabRow.append(ordTabBtn, terTabBtn);
  viewport.appendChild(tabRow);

  if (workshopTab === 'orders') {
    const orderGrid = document.createElement('div');
    orderGrid.className = 'grid-cards';

    for (const order of snap.availableOrders) {
      const card = document.createElement('div');
      card.className = 'panel-box';
      card.style.cssText = 'display:flex;flex-direction:column;justify-content:space-between;';
      card.innerHTML = `
        <div>
          <div class="pixel-h3" style="color:var(--amber);">${order.title}</div>
          <p style="font-size:11px;color:var(--muted);margin:0 0 8px;line-height:1.35;">${order.brief}</p>
          <div class="stat-row"><span class="stat-label">Тир / Прочность</span><span class="stat-val">${order.tier} / ≥${order.g0}</span></div>
          <div class="stat-row"><span class="stat-label">Бюджет / Монтаж</span><span class="stat-val">${order.B} / ${order.F}</span></div>
          <div class="stat-row"><span class="stat-label">Награда / Точность</span><span class="stat-val" style="color:var(--gold);">${order.R_fixed} кр. (${Math.round(order.tol * 100)}%)</span></div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.className = 'btn btn-primary';
      btn.style.width = '100%';
      btn.style.marginTop = '8px';
      btn.textContent = 'ОТКРЫТЬ КОНТРАКТ';
      btn.addEventListener('click', () => store.selectOrder(order.id));
      card.appendChild(btn);
      orderGrid.appendChild(card);
    }
    viewport.appendChild(orderGrid);
  } else if (snap.completedTerraces.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'panel-box';
    empty.style.fontSize = '12px';
    empty.style.color = 'var(--muted)';
    empty.textContent = 'Пока ни одна терраса не построена. Выполните первый заказ, чтобы начать калибровку.';
    viewport.appendChild(empty);
  } else {
    const builtGrid = document.createElement('div');
    builtGrid.className = 'grid-cards';
    for (const item of [...snap.completedTerraces].reverse()) {
      const box = document.createElement('div');
      box.className = 'panel-box';
      box.innerHTML = `
        <div style="font-size:12px;color:var(--ok);font-weight:700;">✓ ${item.title}</div>
        <div style="font-size:11px;color:var(--muted);margin-top:4px;">Тир ${item.tier} · Доход +${item.reward} кр. · E=${item.energy}</div>
      `;
      builtGrid.appendChild(box);
    }
    viewport.appendChild(builtGrid);
  }

  // Right controls: Upgrades + Reset
  const upgTitle = document.createElement('h2');
  upgTitle.className = 'pixel-h2';
  upgTitle.style.margin = '0';
  upgTitle.textContent = 'АПГРЕЙДЫ ЛАВКИ';
  controls.appendChild(upgTitle);

  for (const def of UPGRADE_DEFS) {
    const installed = snap.upgrades[def.key];
    const check = canBuyUpgrade(def.key, snap.credits, snap.level, snap.upgrades);
    const box = document.createElement('div');
    box.className = 'panel-box';
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
        <span style="font-size:11px;font-weight:700;color:${installed ? 'var(--ok)' : 'var(--cream)'};">${def.title}</span>
        <span style="font-size:11px;color:var(--gold);">${installed ? 'УСТ.' : `${def.price} кр.`}</span>
      </div>
      <div style="font-size:10px;color:var(--muted);margin:4px 0;line-height:1.35;">${def.description}</div>
    `;
    if (!installed) {
      const btn = document.createElement('button');
      btn.className = check.ok ? 'btn btn-teal' : 'btn';
      btn.disabled = !check.ok;
      btn.style.width = '100%';
      btn.textContent = check.ok ? `КУПИТЬ (${def.price} КР.)` : (check.reason ?? 'НЕДОСТУПНО');
      btn.addEventListener('click', () => store.buyWorkshopUpgrade(def.key));
      box.appendChild(btn);
    }
    controls.appendChild(box);
  }

  const resetBtn = document.createElement('button');
  resetBtn.className = 'btn btn-danger';
  resetBtn.textContent = 'СБРОСИТЬ КАМПАНИЮ';
  resetBtn.addEventListener('click', () => store.resetCampaign());
  controls.appendChild(resetBtn);
}
