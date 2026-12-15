import { ECON, coneR, price } from '../../core';
import type { GameState } from '../../core';
import { actions } from '../../state/gameState';
import { button, panel, row } from '../components/Button';
import { profileStrip } from '../components/ProfileStrip';

function paragraph(value: string): HTMLElement {
  const element = document.createElement('p');
  element.textContent = value;
  return element;
}

export function renderGeologistScreen(s: GameState): HTMLElement {
  const screen = document.createElement('main');
  screen.className = 'screen';
  const title = document.createElement('h1');
  title.textContent = 'Геолог';

  if (s.order === null) {
    screen.append(title, paragraph('Нет активного заказа.'));
    return screen;
  }

  const order = s.order;
  const sumWidth = s.keptD_j.reduce(
    (sum, interval) => sum + interval.x1 - interval.x0,
    0,
  );
  const nextCost = price(s.boreholes + 1, sumWidth, order.W);
  const profile = document.createElement('div');
  profile.className = 'profile-strip';
  profile.innerHTML = profileStrip(s, 'geo');

  const intervalList = document.createElement('div');
  intervalList.className = 'interval-list';
  for (const [index, interval] of s.intervals.entries()) {
    const risk = coneR(interval.a, interval.b, interval.fa, interval.fb, order.L);
    const row = document.createElement('p');
    row.textContent =
      `I${index + 1} · [${interval.a.toFixed(2)}, ${interval.b.toFixed(2)}]` +
      ` · f: ${interval.fa.toFixed(2)} / ${interval.fb.toFixed(2)}` +
      ` · Rᵢ: ${risk.toFixed(2)}`;
    intervalList.append(row);
  }

  const stats = panel(
    'Состояние скважин',
    paragraph(`Скважин: ${s.boreholes}`),
    paragraph(`Остаток бюджета: ₡${s.B_rem.toFixed(1)}`),
    paragraph(`Лучшее f: ${Number.isFinite(s.f_best) ? s.f_best.toFixed(2) : '—'}`),
    paragraph(`Следующая скважина: ₡${nextCost.toFixed(2)}`),
    paragraph(`Порог ε: ${ECON.EPS}`),
  );

  screen.append(
    title,
    panel('Профиль скважины', profile),
    stats,
    panel('Интервалы поиска', intervalList),
  );

  if (s.known.length === 0) {
    screen.append(
      button(
        'Засеять концы',
        () => actions.geologistSeed(),
        { primary: true, disabled: s.keptD_j.length === 0 },
      ),
    );
  } else if (s.intervals.length === 0) {
    screen.append(paragraph('Нет интервалов для дальнейшего бурения.'));
  } else if (s.converged) {
    screen.append(
      panel(
        'Алгоритм сошёлся. Продолжить?',
        paragraph('Нижняя оценка достигла порога остановки.'),
        row(
          button('Продолжить', () => actions.continueGeologist(), {
            primary: true,
          }),
          button('Завершить', () => actions.stopGeologist()),
        ),
      ),
    );
  } else {
    screen.append(
      row(
        button(
          'Бурить',
          () => actions.geologistBore(),
          { primary: true, disabled: s.B_rem < nextCost },
        ),
        button('Остановить', () => actions.stopGeologist()),
      ),
    );
  }

  return screen;
}
