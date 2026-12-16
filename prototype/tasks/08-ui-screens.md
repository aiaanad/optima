# Задача 08 — Экраны без скролла и понятный интерфейс

## Читать перед работой
`prototype/AGENTS.md`, `prototype/docs/UI_STYLE.md`, `prototype/docs/GDD.md`.

## Файлы
* `/index.html`, `/prototype/src/styles/app.css`
* `prototype/src/ui/components/Topbar.ts`, `OptimaConsole.ts`, `CartographerSvg.ts`, `TerraceSvg.ts`
* `prototype/src/ui/screens/*.ts`

## Что сделать
1. Одноэкранная десктопная вёрстка `height: 100vh; overflow: hidden` для `/index.html` и всех экранов `/prototype/` без прокрутки страницы.
2. Понятные формулировки на русском языке без сложных математических терминов на всех экранах; точные формулы/числа показываются в консоли только при активном тумблере **«Инженерный режим»**.
3. `CartographerScreen` + `CartographerSvg`: отображение `min..max`, независимых маркеров `▲?` (скрытая скала) и `~` (вязкий ил), единая терминология «вязкий ил (~)» / «чистый обход», красная/бирюзовая труба по переплате, маяки и режимы Разведка/Фиксация.
4. `AnnealingScreen`: управление нагревом, заморозка `LOCK` (без ручного перетаскивания), журнал последних 5 попыток (`recentLog`), требование остудить схему до `8°`.
5. `GeologistScreen`, `PruneScreen`, `OrderCardScreen`, `WorkshopScreen`, `ValidationResultScreen`: чистый одноэкранный рендер на базе `getUiSnapshot` (включая `minG` площадки через `summarizeRegion` при расчёте связей террасы на `ValidationResultScreen`).
