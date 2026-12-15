# 07. state machine

## Цель

Единственный mutable слой: store + все actions + типизированный GameState.

## Читать

- `AGENTS.md`
- `docs/ARCHITECTURE.md`
- `docs/DATA_MODELS.md`
- `docs/UI.md` (чтобы понимать, какие действия нужны экранам)

## Файлы задачи

- `src/state/store.ts`
- `src/state/gameState.ts`

## `src/state/store.ts`

```ts
export type Listener<T> = (s: T) => void;

export interface Store<T> {
  get(): T;
  set(patch: Partial<T> | ((s: T) => Partial<T>)): void;
  subscribe(l: Listener<T>): () => void;
}
export function createStore<T extends object>(initial: T): Store<T>;
```

## `src/state/gameState.ts`

`export const store = createStore<GameState>(initialState())` и
`export const actions = { ... }`. Начальное состояние — из docs/DATA_MODELS.md.

`actions` (все вызывают `store.set`, никогда не мутируют напрямую):

- `startOrder(tier)` — `order = generateOrder(tier, 42 + tier*1000 + orderIndex)`,
  screen = "ORDER_CARD".
- `cancelOrder()` — `order = null`, screen = "WORKSHOP".
- `acceptOrder()` — `activeCells = initialCells(64, W)`, `nSteps = 0`,
  `B_rem = order.B`, `D_j = []`, screen = "CARTOGRAPHER".
- `cartographerStep()` — цена = `upgrades.cartographer_free_step && nSteps === 0`
  ? 0 : `ECON.C_MAP`; если `B_rem < cost` — no-op; иначе
  `next = cartographerStep(activeCells, W, phi, zone, g0)`;
  `D_j = cellsToIntervals(next)`; `nSteps++`; `B_rem -= cost`.
- `stopCartographer()` — screen = "PRUNE".
- `confirmPrune(kept)` — `keptD_j = kept`, screen = "GEOLOGIST".
- `geologistSeed()` — если `keptD_j` пуст — no-op; иначе
  `r = seedEndpoints(keptD_j, control, B_rem, W)`, применить.
- `geologistBore()` — `stepPijavsky(...)` с текущим состоянием, применить.
- `stopGeologist()` — построить `ValidationInput` из state + order, вызвать
  `validate()`, `screen = "VALIDATION"`.
- `finishResult()` — `fail = !validation.allPass`; `reward = computeReward(`
  `order.R_fixed, B_rem, order.F, fail)`; `xp += fail ? 20 : 100`;
  `credits += reward`; `level = levelForXP(xp)`; `tier = min(level, 3)`;
  `orderIndex++`; `lastReward = reward`; `screen = "RESULT"`.
- `goWorkshop()` — сброс боевого состояния, `order = null`, screen = "WORKSHOP".
  Кредиты/XP/уровень НЕ трогать.
- `buyUpgrade(key)` — если `!canBuyUpgrade` — no-op; иначе `credits -= cost`,
  `upgrades[key] = true`.

## Инварианты

- B_rem никогда не уходит в минус.
- f_best, x_best обновляются только в сторону лучшего.
- Все переходы экранов — только здесь.

## Критерии приёмки

- [ ] Полный проход `startOrder(1) → acceptOrder → cartographerStep × k →
      stopCartographer → confirmPrune → geologistSeed → geologistBore × k →
      stopGeologist → finishResult → goWorkshop` возвращает store в WORKSHOP,
      сохраняя credits/xp.
- [ ] При нуле кредитов и B_rem < C_map `cartographerStep` не падает.
- [ ] `canBuyUpgrade` блокирует покупку при недостатке уровня.

## Что НЕ делать

- Никакой логики рендера.
- Никаких DOM-обращений.
