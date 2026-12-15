# 08. UI screens

## Цель

Все 7 экранов + общие компоненты. Единственное место, где есть DOM.

## Читать

- `AGENTS.md`
- `docs/UI.md` (полное описание каждого экрана)
- `docs/STYLE.md` (токены, полоса профиля)
- `src/core/types.ts` (готов)
- `src/state/gameState.ts` (готов)

## Файлы задачи

- `src/ui/App.ts`
- `src/ui/screens/WorkshopScreen.ts`
- `src/ui/screens/OrderCardScreen.ts`
- `src/ui/screens/CartographerScreen.ts`
- `src/ui/screens/PruneScreen.ts`
- `src/ui/screens/GeologistScreen.ts`
- `src/ui/screens/ValidationScreen.ts`
- `src/ui/screens/ResultScreen.ts`
- `src/ui/components/Button.ts`
- `src/ui/components/ProfileStrip.ts`
- `src/main.ts` (переписать: подключить App)

## `src/ui/components/Button.ts`

```ts
export function button(
  label: string,
  onClick: () => void,
  opts?: { disabled?: boolean; kind?: "default" | "primary" },
): HTMLButtonElement;
export function row(...children: (HTMLElement | string)[]): HTMLElement;
export function panel(title: string, ...children: HTMLElement[]): HTMLElement;
```

## `src/ui/components/ProfileStrip.ts`

```ts
export type StripMode = "map" | "geo";
export function profileStrip(s: GameState, mode: StripMode): string;
```

Возвращает SVG-строку для `innerHTML`. Правила отрисовки — в docs/STYLE.md,
секция «Полоса профиля». В режиме `map` показывать: зону, g(x), активные
ячейки, D_j. В режиме `geo`: скважины-штрихи, куски f между known-точками,
D_j (использовать `state.D_j.length ? D_j : keptD_j`).

## Экраны

Каждый `render<X>Screen(s: GameState): HTMLElement`. Детали — в docs/UI.md.
Никакой логики, только `s.xxx`, вызовы `actions.xxx`, вызовы компонентов.

## `src/ui/App.ts`

```ts
export function mount(root: HTMLElement): void;
```

Подписка на `store.subscribe`, перерисовка при каждом изменении. Диспетчер
по `s.screen`: `WORKSHOP → WorkshopScreen`, и т.д. Простая перерисовка
`root.innerHTML = ""; root.append(screenElement)` — этого достаточно для
прототипа.

`src/main.ts`:

```ts
import "./styles/tokens.css";
import "./styles/app.css";
import { mount } from "./ui/App";
const root = document.getElementById("app");
if (!root) throw new Error("#app not found");
mount(root);
```

## Обязательные элементы (напоминание из docs/UI.md)

- WORKSHOP: кредиты, уровень, XP, слоты по уровню, два блока улучшений.
- ORDER_CARD: все поля заказа + «Отмена»/«Взять».
- CARTOGRAPHER: профиль, B_rem, n_steps, цена, «Шаг», «Остановить».
- PRUNE: чекбоксы D_j, «Подтвердить набор».
- GEOLOGIST: профиль, скважины, f_best, цена скважины, «Засеять/Бурить»,
  «Остановить», плашка при `converged`.
- VALIDATION: три PASS/FAIL с причинами, «Завершить».
- RESULT: reward, savings, XP, уровень, «В мастерскую».

## Критерии приёмки

- [ ] Игра проходится от WORKSHOP до RESULT по кликам.
- [ ] Все кнопки работают; disabled-состояния соответствуют docs/UI.md.
- [ ] Профиль отрисовывается на каждом этапе, D_j видны.
- [ ] Нет магических цветов; всё через `var(--...)`.
- [ ] Никакой бизнес-логики в UI (если ловишь себя на вычислении бюджетных
      правил — стоп, это в actions).

## Что НЕ делать

- Не тянуть UI-библиотеки.
- Не анимировать длиннее 150 мс.
- Не вычислять f/g/валидацию в UI — только читать из state.
