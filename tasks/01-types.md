# 01. Types & contracts

## Цель

Все типы из `docs/DATA_MODELS.md` в `src/core/types.ts` и единая точка
экспорта `src/core/index.ts`.

## Читать

- `AGENTS.md`
- `docs/DATA_MODELS.md`

## Файлы задачи

- `src/core/types.ts`
- `src/core/index.ts`

## Что создать

`src/core/types.ts` — дословно все интерфейсы и типы из `docs/DATA_MODELS.md`.
Плюс `export interface ValidationInput` (см. ниже), чтобы `validate()` в
task 06 мог сразу импортировать.

```ts
export interface ValidationInput {
  B_rem: number;
  F: number;
  x_best: number;
  f_best: number;
  W: number;
  tol: number;
  x_true: number;
  f_min: number;
  L: number;
  control: ControlPoint[];
  zone: { left: number; right: number };
  g0: number;
  phi: number;
}
```

`src/core/index.ts` — `export * from "./types";`
Позже (по мере готовности задач 02–06) сюда добавляются новые `export *`.

## Критерии приёмки

- [ ] Все типы из docs/DATA_MODELS.md присутствуют с теми же именами полей.
- [ ] `npx tsc --noEmit` зелёный.
- [ ] `src/core/index.ts` реэкспортирует всё из `types.ts`.

## Что НЕ делать

- Никакой логики, только объявления.
- Не менять имена полей. Если не хватает поля — стоп-сигнал.
