# Задача 03 — Картограф (сужение K подобластей) + ACO (ловушка вязкости) + развёртка

## Читать перед работой
`prototype/AGENTS.md`, `prototype/docs/ALGORITHMS.md` (разделы 1 и 2).

## Файлы
* `prototype/src/core/cartographer.ts`
* `prototype/src/core/aco.ts`
* `prototype/src/core/index.ts`
* `prototype/test/core.test.ts`

## Что сделать
1. В `cartographer.ts`:
   - `playerNarrow(cells, selectedIds, keepLimit, truth, g0)` — дробит выбранные клетки (до `keepLimit`, или `keepLimit * 2` на втором уровне) на `2×2` независимые подобласти, пересчитывая `minG`, `maxG`, `subRock` и `drag` через `summarizeRegion`;
   - `solverProbeStep` / `solverNarrow` / `solverPickPad` приоритезируют чистые клетки (`!subRock && minG >= g0`) и сохраняют западный коридор подхода.
2. В `aco.ts`:
   - `initAco` стартует в режиме `exploit` с устаревшим следом `TAU_STALE = 8.0` на внутренних рёбрах ила и выходах из `srcRoot` в ил, и `TAU_INIT = 0.15` на чистом обходе;
   - `computePipeSurcharge(pathIds, dragGrid)` начисляет до `28` кр. переплаты за вязкие клетки;
   - `stepAco` поддерживает режимы `explore` (`α=0.65, β=1.75, ρ=0.34`, прямое/направленное притяжение маяков по чистому грунту и полное чутьё стоимости грунта) и `exploit` (`α=2.25, β=1.05, ρ=0.14`, слепая инерция следа) с обновлением маршрута по текущему батчу волн и `keptFactor = 0.88 / 0.96 / 1.12`;
   - `unrollPathTo1D` формирует `{D_j}`, `s_true`, `f_min`, `L_path`.

## Проверка
Тесты: отсутствие bounding box; проявление чистого кармана сужением; стартовое попадание ACO в вязкую срезку (`pipeSurcharge > 0`) и уход на чистый обход (`pipeSurcharge = 0`) после маяка + `explore`.
