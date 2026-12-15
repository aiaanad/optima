# Задача 08 — Все экраны в инди-стиле и SVG-визуализация

## Читать перед работой
`prototype/AGENTS.md`, `prototype/docs/UI_STYLE.md`, `prototype/docs/GDD.md`.

## Файлы
* `prototype/src/ui/App.ts`
* `prototype/src/ui/components/Topbar.ts`
* `prototype/src/ui/components/OptimaConsole.ts`
* `prototype/src/ui/components/CartographerSvg.ts`
* `prototype/src/ui/components/TerraceSvg.ts`
* `prototype/src/ui/screens/WorkshopScreen.ts`
* `prototype/src/ui/screens/OrderCardScreen.ts`
* `prototype/src/ui/screens/CartographerScreen.ts`
* `prototype/src/ui/screens/PruneScreen.ts`
* `prototype/src/ui/screens/GeologistScreen.ts`
* `prototype/src/ui/screens/AnnealingScreen.ts`
* `prototype/src/ui/screens/ValidationResultScreen.ts`

## Что сделать
1. Собрать все экраны строго на базе `getUiSnapshot` (без формул в UI).
2. `WorkshopScreen`: профиль ОПТИМЫ (`v0.1..v3.0`, шкала XP), дерево 6 апгрейдов, стойка заказов (1–3 слота), галерея оживших террас, кнопка сброса.
3. `CartographerScreen` + `CartographerSvg`: скрытые до зондирования скалы (удар о скалу = `-3 кр.`), подсказки `!N`, многошаговое сужение до `K` подобластей `2×2`, выбор площадки `P★`, управление ACO (маяки `М1/М2` с кольцами-целями, режим Разведка/Фиксация, нити феромонов и явная труба водопровода `S → P★` со стрелками потока).
4. `PruneScreen`: выбор оставляемых интервалов `{D_j}` с живым прогнозом `p_k`.
5. `GeologistScreen`: кликабельный SVG-график, **по умолчанию масштабированный к интервалам `{D_j}`** (с переключателем `[Фокус {D_j} / Вся трасса 0..100]`, разметкой оси X и живым перекрестием прицеливания под курсором), пилой Пиявского (`R_i`), **полностью скрытым** `f(s)` и кнопкой подсказки ОПТИМЫ (`solverStep`).
6. `AnnealingScreen` + `TerraceSvg`: наглядная SVG-схема террасы `5×5` с иконками модулей (купол оранжереи, опреснитель, солнечный щит, ветробарьер, накопитель, ввод трубы), линиями связей синергий/конфликтов (`-14`, `-10`, `+12`), разбивкой энергии `E`, клик-заморозкой и кнопками температуры.
7. `ValidationResultScreen`: чек-лист 4 критериев, раскрытие истинного профиля `f(s)` поверх точек игрока и `keptD_j`, живая SVG-схема `TerraceSvg` ожившей террасы.
8. Тумблер **«Инженерный режим»** в Topbar для показа точных формул и метрик.

## Проверка
`npm run lint && npm run build` + визуальная проверка в браузере всех экранов.
