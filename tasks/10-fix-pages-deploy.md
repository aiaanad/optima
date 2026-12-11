# 10. fix Pages deploy (path-based: optima + mochi-tetris)

## Цель

Привести репозиторий к единому деплою на GitHub Pages с двумя приложениями
по путям:

- https://aiaanad.github.io/optima/                → лендинг со ссылками
- https://aiaanad.github.io/optima/optima/         → TETIS-7
- https://aiaanad.github.io/optima/mochi-tetris/   → Mochi Tetris

Один репозиторий, один домен, один environment `github-pages`, один workflow.
Триггер — только `main`. Никаких отдельных `mochi-tetris` / `gh-pages-src`
веток в триггерах.

## Важно

- Это инфраструктурная задача. **Не трогать** бизнес-логику: `src/core/**`,
  `src/state/**`, `src/ui/**`, `docs/**`, `AGENTS.md`, `SPEC.md`,
  `tasks/00..09`.
- Не менять зависимости в `package.json`. Только блок `scripts`.
- Не переименовывать проект, не удалять ветки, не делать `git reset`.
- При неоднозначности — остановись и напиши в отчёте, что именно
  не удалось однозначно определить.

## Шаг 0. Диагностика (обязательно первым, без изменений файлов)

Выполни и зафиксируй в отчёте:

```powershell
git branch -a
Get-ChildItem -Force
Get-ChildItem .\.github\workflows -ErrorAction SilentlyContinue
Get-Content .\vite.config.ts
Get-Content .\package.json
if (Test-Path .\games\mochi-tetris) { Get-ChildItem .\games\mochi-tetris }
if (Test-Path .\package-lock.json) { 'lock: yes' } else { 'lock: no' }
if (Test-Path .\.gitignore) { Get-Content .\.gitignore }