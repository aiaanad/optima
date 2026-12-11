# 04. geologist

## Цель

Цена скважины, конус R, инициализация (засев концов), шаг Пиявского.

## Читать

- `AGENTS.md`
- `docs/ALGORITHMS.md` (секция Геолог)

## Файлы задачи

- `src/core/geologist.ts`
- `src/core/index.ts` (дописать export)
- `test/geologist.test.ts`

## Сигнатуры

```ts
export function price(k: number, sumWidth: number, W: number): number;
export function coneR(a: number, b: number, fa: number, fb: number, L: number): number;

export interface GeologistInit {
  known: KnownPoint[];
  intervals: IntervalState[];
  B_rem: number;
  f_best: number;
  x_best: number;
  boreholes: number;
  error?: "budget";
}
export function seedEndpoints(
  keptD: Interval[], control: ControlPoint[], B_rem: number, W: number,
): GeologistInit;

export interface GeologistState {
  known: KnownPoint[];
  intervals: IntervalState[];
  B_rem: number;
  f_best: number;
  x_best: number;
  boreholes: number;
  converged: boolean;
}
export function stepPijavsky(
  s: GeologistState, control: ControlPoint[],
  L: number, W: number, epsilon: number,
): GeologistState;
```

## Требования

- `price(k, sumWidth, W) = 10 · (1 + 0.1·k) · (1 + 0.2·sumWidth/W)`.
- `coneR(a, b, fa, fb, L) = (fa + fb − L·(b−a)) / 2`.
- `seedEndpoints`: для каждого D_j бурить левый и правый концы, списывая
  `price(k, sumWidth, W)`. `sumWidth` — до цикла. При нехватке бюджета —
  вернуть текущее состояние + `error: "budget"`.
- `stepPijavsky`:
  - если intervals пусты — вернуть `{...s, converged: true}`;
  - вычислить R_i, R_min, индекс;
  - если R_min ≥ f_best − ε — `converged: true`, без бурения;
  - x_new = (a+b)/2 + (fa−fb)/(2L), clamp в [a,b];
  - k = boreholes + 1; суммарная ширина — по текущим intervals;
  - если B_rem < p_k — вернуть без изменений (кроме converged: false);
  - иначе: списать, записать known, заменить interval на два, обновить
    f_best/x_best.

## Критерии приёмки

- [ ] `price(1, 0, 100) === 11` (с точностью EPS).
- [ ] `coneR(0, 10, 100, 100, 1) === 95`.
- [ ] `seedEndpoints` на 1 интервале создаёт 2 точки, списывает 2 цены.
- [ ] `stepPijavsky` на равных концах (fa=fb) даёт x_new = середина.
- [ ] `converged === true` при очень широком интервале (L большой).

## Что НЕ делать

- Не выходить за [a, b].
- Не продолжать при нехватке бюджета.
- Не использовать `Math.random()`.
