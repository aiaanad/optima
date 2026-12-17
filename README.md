# ОПТИМА // ТЕТИС-7

- [Играть](https://aiaanad.github.io/optima/release/)
- [Актуальный Game Design Document](docs/GDD.md)
- [Презентация PowerPoint](docs/presentation.pptx) · [PDF](docs/presentation.pdf)

Браузерная инженерная игра о возвращении воды поселениям Тетис-7. Игрок исследует грунт, прокладывает водопровод, уточняет опору и собирает террасу в пределах бюджета. Релиз содержит 15 сюжетных заказов, оборудование, архив и четыре испытания.

## Игры

| Раздел | Ссылка |
|---|---|
| Витрина проекта | [Открыть](https://aiaanad.github.io/optima/) |
| ОПТИМА — релиз | [Играть](https://aiaanad.github.io/optima/release/) |
| ОПТИМА — прототип | [Играть](https://aiaanad.github.io/optima/prototype/) |
| Моти-Тетрис | [Играть](https://aiaanad.github.io/optima/mochi-tetris/) |

## Локальный запуск

Требуется Node.js 22. Из корня репозитория:

```bash
npm ci
npm run dev
```

Откройте http://localhost:3000/ или адрес из вывода Vite. Релиз доступен по пути `/release/`, прототип — `/prototype/`.

## Проверка и сборка

```bash
npm run lint
npm test -- --no-file-parallelism
npm run build
```

`npm run build:pages` собирает сайт с базовым путём `/optima/`. Обычная сборка использует относительные пути. [GitHub Actions](.github/workflows/deploy-pages.yml) проверяет проект и публикует содержимое `dist/` при push в `main` или ручном запуске.

## Структура

- `release/` — релиз ОПТИМЫ и его тесты.
- `prototype/` — прототип и общие алгоритмы, используемые релизом.
- `mochi-tetris/` — отдельная мини-игра.
- `archive/prototype-v0/` — исходники ранней версии.
- `docs/` — актуальный ГДД и презентация. Источники ресурсов перечислены в конце ГДД.
