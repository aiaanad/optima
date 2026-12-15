# Задача 00 — Инди-каркас и CSS-токены

## Читать перед работой
`prototype/AGENTS.md`, `prototype/docs/UI_STYLE.md`.

## Файлы
* `prototype/src/styles/tokens.css`
* `prototype/src/styles/app.css`
* `prototype/src/main.ts`

## Что сделать
1. Перенести палитру из `UI_STYLE.md` (`#171413`, `#201c1a`, `#4a3f38`, `#ffb347`, `#4fd8c8`, `#e8ddc4`, `#d4b45c`, `#e26d5c`, `#78e89a`) в `tokens.css`.
2. Настроить два шрифтовых токена (`--font-pixel: 'Press Start 2P', monospace`, `--font-mono: 'JetBrains Mono', monospace`), мягкий CRT-слой (`pointer-events: none`) и 4-зонную сетку терминала (`topbar`, `viewport`, `controls`, `console`).
3. Подключить стили в `main.ts` и отрисовать пустой каркас терминала.

## Проверка
`npm run lint && npm run build`.
