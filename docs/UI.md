# UI — экран за экраном

Все экраны рендерятся в `#app` в `index.html`. Один экран = одна функция
`render<Screen>(state): HTMLElement` (см. tasks/08).

Стили — только через `src/styles/tokens.css` (см. `docs/STYLE.md`).

## 1. WORKSHOP

Панели:

- «Мастерская»: кредиты (₡X.X), уровень, XP. Формат XP: `X / Y` (Y = 200 при
  ур.1, 500 при ур.2, `—` при ур.3).
- «Заказы»: N слотов по `slotsForLevel(level)`. Слот = тир + кнопка «Взять
  заказ». Нажатие → `actions.startOrder(tier)` → ORDER_CARD.
- «Улучшения»: два блока — «Калибровка картографа», «Аварийная перепроверка».
  Показать цену, требование уровня, статус (куплено / доступно). Кнопка
  «Купить» → `actions.buyUpgrade(key)`. Disabled, если уровень мал, кредитов
  мало или уже куплено.

## 2. ORDER_CARD

Показать карточку заказа:

- id, тир
- бюджет B, финальный монтаж F, награда R_fixed, штраф (−0.2·R_fixed)
- tol, зона [left, right], g0, L

Кнопки: «Отмена» (→ WORKSHOP), «Взять заказ» (→ `actions.acceptOrder()` →
CARTOGRAPHER).

## 3. CARTOGRAPHER

Элементы:

- ProfileStrip в режиме `map`: зона, кривая g(x), активные ячейки, D_j.
- Инфо: B_rem, n_steps, цена следующего шага (с учётом бесплатного).
- Кнопки: «Шаг (N кр.)» → `actions.cartographerStep()`, «Остановить» →
  `actions.stopCartographer()` (переход в PRUNE).

Кнопка «Шаг» disabled, если B_rem < цена. Если улучшение 1 куплено и
n_steps == 0 — цена 0 и кнопка подписана «Шаг (0 кр.)».

## 4. PRUNE

Список D_j: индекс, [x0, x1], ширина. Чекбокс на каждый. По умолчанию все
отмечены.

Кнопка «Подтвердить набор» → `actions.confirmPrune(kept)` → GEOLOGIST.
Disabled, если отмечено 0 интервалов.

## 5. GEOLOGIST

Элементы:

- ProfileStrip в режиме `geo`: скважины (штрихи), куски f между известными
  точками, конусы R_i (если хватает ширины полосы — допустимо пропустить,
  но R_i для интервалов показывать текстом в списке ниже).
- Инфо: скважин (k), B_rem, f_best, цена следующей скважины, ε.
- Список интервалов: [a, b], fa, fb, R_i.
- Если `known` пуст — кнопка «Засеять концы» → `actions.geologistSeed()`.
- Если засев уже был — кнопка «Бурить» → `actions.geologistBore()`. Disabled,
  если B_rem < цена или `converged` уже true.
- Кнопка «Остановить» → `actions.stopGeologist()` (переход в VALIDATION).

Если `converged == true` — показать плашку «Алгоритм сошёлся. Продолжить?»
с кнопками «Продолжить» (просто скрыть плашку и разблокировать «Бурить»),
«Завершить» → `actions.stopGeologist()`.

## 6. VALIDATION

Три строки с PASS/FAIL и причинами (из `ValidationResult`):

- Бюджет: PASS если B_rem ≥ F, иначе FAIL с reason.
- Точность: PASS если `(pos OR val) AND slope`, иначе FAIL с reason.
- Среда: PASS если in_zone AND g_ok, иначе FAIL с reason.

Кнопка «Завершить» → `actions.finishResult()` → RESULT.

Если провал и доступен retry (улучшение 2 куплено и не использовано) —
показать кнопку «Перепроверить» → `actions.retryValidation()`
(возврат в GEOLOGIST с текущим B_rem, без штрафа до финального провала).

## 7. RESULT

Показать:

- Награда (+) или штраф (−) в кредитах.
- Savings (если успех).
- Начислено XP.
- Текущий уровень, кредиты.

Кнопка «В мастерскую» → `actions.goWorkshop()`.

## Общие компоненты

- `Button.ts` — `button(label, onClick, opts?)`, `row(...children)`,
  `panel(title, ...children)`.
- `ProfileStrip.ts` — `profileStrip(state, mode) → string` (SVG-разметка).
  mode = `"map"` или `"geo"`.

Компоненты принимают state и возвращают либо HTMLElement, либо строку
(для innerHTML). Логики внутри не больше, чем «прочитать поле и отрисовать».
