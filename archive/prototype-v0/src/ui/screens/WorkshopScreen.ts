import {
  UPGRADE_COST,
  UPGRADE_REQ_LEVEL,
  canBuyUpgrade,
  slotsForLevel,
} from '../../core';
import type { GameState, Tier, UpgradeFlags } from '../../core';
import { actions } from '../../state/gameState';
import { button, panel } from '../components/Button';

function text(value: string, className?: string): HTMLElement {
  const element = document.createElement('p');
  element.textContent = value;
  if (className !== undefined) {
    element.className = className;
  }
  return element;
}

export function renderWorkshopScreen(s: GameState): HTMLElement {
  const screen = document.createElement('main');
  screen.className = 'screen';

  const header = document.createElement('header');
  header.className = 'screen-header';
  const title = document.createElement('h1');
  title.textContent = 'Мастерская';
  const subtitle = document.createElement('p');
  subtitle.textContent = 'Экспедиционное бюро ТЕТИС-7';
  header.append(title, subtitle);

  const nextXP = s.level === 1 ? '200' : s.level === 2 ? '500' : '—';
  const workshop = panel(
    'Сводка экспедиции',
    text(`Кредиты: ₡${s.credits.toFixed(1)}`, 'stat-value'),
    text(`Уровень ${s.level} · XP ${s.xp} / ${nextXP}`),
  );

  const availableTiers: Tier[] = [1];
  if (s.level >= 2) {
    availableTiers.push(2);
  }
  if (s.level >= 3) {
    availableTiers.push(3);
  }
  const orderSlots = document.createElement('div');
  orderSlots.className = 'slots';
  for (const tier of availableTiers.slice(0, slotsForLevel(s.level))) {
    const slot = panel(
      `Заказ · тир ${tier}`,
      text(`Полевой контракт уровня ${tier}.`),
      button('Взять заказ', () => actions.startOrder(tier), { primary: true }),
    );
    slot.classList.add('slot-card');
    orderSlots.append(slot);
  }
  const orders = panel('Заказы', orderSlots);

  const upgradeDefinitions: Array<{
    key: keyof UpgradeFlags;
    title: string;
    requirement: number;
  }> = [
    {
      key: 'cartographer_free_step',
      title: 'Калибровка картографа',
      requirement: UPGRADE_REQ_LEVEL.cartographer_free_step,
    },
    {
      key: 'validation_retry',
      title: 'Аварийная перепроверка',
      requirement: UPGRADE_REQ_LEVEL.validation_retry,
    },
  ];
  const upgrades = upgradeDefinitions.map((upgrade) => {
    const owned = s.upgrades[upgrade.key];
    const affordable = canBuyUpgrade(
      upgrade.key,
      s.level,
      s.credits,
      s.upgrades,
    );
    const section = panel(
      upgrade.title,
      text(`Цена: ₡${UPGRADE_COST[upgrade.key]}`),
      text(`Требуется уровень ${upgrade.requirement}.`),
      text(owned ? 'Статус: куплено' : 'Статус: доступно'),
      button(
        owned ? 'Куплено' : 'Купить',
        () => actions.buyUpgrade(upgrade.key),
        { disabled: !affordable, primary: affordable },
      ),
    );
    section.classList.add('upgrade-card');
    return section;
  });
  const upgradeList = document.createElement('div');
  upgradeList.className = 'slots';
  upgradeList.append(...upgrades);
  const upgradePanel = panel('Улучшения', upgradeList);

  screen.append(header, workshop, orders, upgradePanel);
  return screen;
}
