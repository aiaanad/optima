# ОПТИМА // ТЕТИС-7

Браузерная инженерная игра о возвращении воды поселениям Тетис-7. Игрок исследует грунт, прокладывает водопровод, уточняет опору и собирает террасу в пределах бюджета.

![Стартовый экран игры ОПТИМА // ТЕТИС-7](./release/docs/release-screen.png)

## Играть на GitHub Pages

| Раздел | Содержание |
|---|---|
| [Витрина](https://aiaanad.github.io/optima/) | Навигация по проекту |
| [Релиз](https://aiaanad.github.io/optima/release/) | Кампания из 15 заказов, оборудование, архив и испытания |
| [Прототип](https://aiaanad.github.io/optima/prototype/) | Исходная игровая версия для сравнения |
| [Моти-Тетрис](https://aiaanad.github.io/optima/mochi-tetris/) | Отдельная браузерная мини-игра |
| [Исходный GDD в PDF](https://aiaanad.github.io/optima/gdd/optima-gdd.pdf) | Исторический геймдизайн-документ |

## Документация

Проектирование информационной системы:

- [Дизайн-документ по дисциплине «Проектирование информационных систем»](./docs/design/design-document.md)
- [Печатная версия PDF](./docs/design/design-document.pdf) и [HTML](./docs/design/design-document.html)
- [Диаграммы, проверка и история документа](./docs/design/README.md)
- [Анализ, постановка и схемы актуальной оптимизационной задачи](./docs/optimization/README.md) — подготовлены по коду; статус ранее сданных материалов курса указан внутри
- Общий [репозиторий проекта и материалов по оптимизации](https://github.com/aiaanad/optima)
- [Презентация по методам оптимизации на 4–5 минут](./docs/presentation/README.md) — PowerPoint, PDF, текст выступления и ответы на вопросы

Основные спецификации релиза находятся в [release/docs](./release/docs/).

- [Игровой цикл и правила](./release/docs/GDD.md)
- [Кампания](./release/docs/CAMPAIGN.md) и [экономика](./release/docs/ECONOMY.md)
- [Алгоритмы](./release/docs/ALGORITHMS.md) и [метрики](./release/docs/METRICS.md)
- [Архитектура](./release/docs/ARCHITECTURE.md) и [модели данных](./release/docs/DATA_MODELS.md)
- [Интерфейс](./release/docs/UI_STYLE.md) и [задачи релиза](./release/tasks/)

Спецификации прототипа доступны в [prototype/docs](./prototype/docs/), очередь задач — в [prototype/tasks](./prototype/tasks/README.md). Исходный PDF хранится в [gdd](./gdd/). Для текущих правил релиза используйте спецификации release.

## Локальный запуск

Требуется Node.js 22.

```bash
npm ci
npm run dev
```

Откройте http://localhost:3000/ или адрес из вывода Vite. Игра доступна по пути `/release/`, прототип — `/prototype/`.

```bash
npm run lint
npm test -- --no-file-parallelism
npm run build
```

## Публикация

[Конфигурация Vite](./vite.config.ts) собирает страницы в `dist/`. [GitHub Actions](./.github/workflows/deploy-pages.yml) запускает проверки и публикует сборку при push в `main` или вручную через `workflow_dispatch`.
