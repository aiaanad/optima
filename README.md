# ОПТИМА // ТЕТИС-7

Репозиторий содержит витрину проекта, браузерный прототип игры, страницу будущего релиза, Моти-Тетрис и документацию.

## Играть

- [Открыть витрину проекта на GitHub Pages](https://aiaanad.github.io/optima/)
- [Открыть прототип ОПТИМА // ТЕТИС-7](https://aiaanad.github.io/optima/prototype/)
- [Открыть страницу будущего релиза](https://aiaanad.github.io/optima/release/)
- [Играть в Моти-Тетрис](https://aiaanad.github.io/optima/mochi-tetris/)
- [Открыть исходный GDD в PDF](https://aiaanad.github.io/optima/gdd/optima-gdd.pdf)

## Документация проекта

Проектирование информационной системы:

- [Дизайн-документ по дисциплине «Проектирование информационных систем»](./docs/design/design-document.md)
- [Печатная версия PDF](./docs/design/design-document.pdf) и [HTML](./docs/design/design-document.html)
- [Диаграммы, проверка и история документа](./docs/design/README.md)
- [Анализ, постановка и схемы актуальной оптимизационной задачи](./docs/optimization/README.md) — подготовлены по коду; статус ранее сданных материалов курса указан внутри
- Общий [репозиторий проекта и материалов по оптимизации](https://github.com/aiaanad/optima)
- [Презентация по методам оптимизации на 4–5 минут](./docs/presentation/README.md) — PowerPoint, PDF, текст выступления и ответы на вопросы

Актуальные спецификации прототипа лежат в [`prototype/docs/`](./prototype/docs/):

- [Геймдизайн-документ прототипа](./prototype/docs/GDD.md)
- [Алгоритмы и математические формулы](./prototype/docs/ALGORITHMS.md)
- [Архитектура и переходы экранов](./prototype/docs/ARCHITECTURE.md)
- [Модели данных и изоляция скрытой информации](./prototype/docs/DATA_MODELS.md)
- [Экономика, заказы и улучшения](./prototype/docs/ECONOMY.md)
- [Метрики и критерии качества](./prototype/docs/METRICS.md)
- [Стиль и интерфейс](./prototype/docs/UI_STYLE.md)
- [Очередь задач прототипа](./prototype/tasks/README.md)

PDF в [`gdd/`](./gdd/) — исходный исторический GDD; для текущей реализации приоритетны спецификации в `prototype/docs/`.

## Запуск и проверка

Требуется Node.js (в CI используется версия 22).

```bash
npm ci
npm run dev
```

Vite покажет адрес локального сервера, обычно `http://localhost:3000/`. Прототип доступен по адресу `/prototype/`.

Проверки и production-сборка:

```bash
npm run lint
npm test
npm run build
```

## Страницы и публикация

GitHub Pages публикует сборку из `dist/`. Страницы соответствуют маршрутам, настроенным в [vite.config.ts](./vite.config.ts) и [workflow публикации](./.github/workflows/deploy-pages.yml):

| Страница | GitHub Pages |
|---|---|
| Витрина | [aiaanad.github.io/optima/](https://aiaanad.github.io/optima/) |
| Прототип | [aiaanad.github.io/optima/prototype/](https://aiaanad.github.io/optima/prototype/) |
| Будущий релиз | [aiaanad.github.io/optima/release/](https://aiaanad.github.io/optima/release/) |
| Моти-Тетрис | [aiaanad.github.io/optima/mochi-tetris/](https://aiaanad.github.io/optima/mochi-tetris/) |
| GDD PDF | [aiaanad.github.io/optima/gdd/optima-gdd.pdf](https://aiaanad.github.io/optima/gdd/optima-gdd.pdf) |

Публикация запускается GitHub Actions при push в `main` или вручную через `workflow_dispatch`.

## История проектной документации

| Версия | Дата | Изменение |
|---|---|---|
| 1.0 | 17.12.2026 | Добавлены дизайн-документ, IDEF0, C4, UML, требования, трассируемость и материалы а–г по актуальному TypeScript-прототипу (база `68016f4`) |
