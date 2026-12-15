# 00. Bootstrap

## Цель

Пустой запускаемый проект Vite + TypeScript strict + Vitest, с дизайн-
токенами и пустым экраном «ОПТИМА // ТЕТИС-7».

## Читать

- `AGENTS.md`
- `docs/STYLE.md`

## Файлы задачи (только эти)

- `package.json`
- `tsconfig.json`
- `vite.config.ts`
- `index.html`
- `src/main.ts`
- `src/styles/tokens.css`
- `src/styles/app.css`

## Что создать

`package.json`:

- `"type": "module"`
- scripts: `dev`, `build`, `preview`, `test`
- devDependencies: `vite`, `typescript`, `vitest`

`tsconfig.json`:

- target ES2022, module ESNext, moduleResolution Bundler
- strict: true, noUncheckedIndexedAccess: true
- lib: ES2022, DOM
- include: src, test

`vite.config.ts` — пустой конфиг, порт 5173.

`index.html` — `<div id="app">` и `<script type="module" src="/src/main.ts">`.

`src/main.ts` — импортирует стили, вставляет в `#app` заголовок
«ОПТИМА // ТЕТИС-7».

`src/styles/tokens.css` — все токены из `docs/STYLE.md` как `:root { ... }`.

`src/styles/app.css` — базовые правила: body фон `--bg`, шрифт `--font-mono`,
цвет `--text`; `.panel`, `.btn`, `.btn-primary`, `.row`, `.slots`, `.slot`,
`.check`. Опрятно, без излишеств.

## Критерии приёмки

- [ ] `npm install && npm run dev` открывает страницу с заголовком.
- [ ] `npm run build` без ошибок.
- [ ] В DevTools видны CSS-переменные из `docs/STYLE.md`.
- [ ] `.gitignore` (уже создан) исключает `node_modules` и `dist`.
- [ ] `vite.config.ts` содержит `base: '/optima/optima/'` и
      `build.outDir: 'dist/optima'`.
- [ ] `vitest.config.ts` ограничивает
      `include: ['test/**/*.test.ts']`.

## Что НЕ делать

- Никакой игровой логики.
- Никаких дополнительных npm-пакетов.
- Никаких картинок и шрифтов из сети (в CSS — только font-stack, без @import).
