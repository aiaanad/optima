# Происхождение ресурсов и инструментов

Реестр составлен по файлам репозитория `aiaanad/optima`, включая релиз, прототип, отдельный Моти-Тетрис и материалы защиты. Ниже перечислены подтверждённые сведения о ресурсах и инструментах.

## Шрифты

| Ресурс и авторский проект | Где используется | Источник и лицензия |
|---|---|---|
| Press Start 2P, The Press Start 2P Project Authors | Витрина, короткие заголовки прототипа и релиза | [Google Fonts](https://fonts.google.com/specimen/Press+Start+2P), [SIL Open Font License 1.1](https://github.com/google/fonts/blob/main/ofl/pressstart2p/OFL.txt) |
| JetBrains Mono, The JetBrains Mono Project Authors | Тексты и формулы интерфейса, витрина; также Моти-Тетрис | [Проект JetBrains](https://github.com/JetBrains/JetBrainsMono), [SIL Open Font License 1.1](https://github.com/google/fonts/blob/main/ofl/jetbrainsmono/OFL.txt) |
| Comfortaa, The Comfortaa Project Authors | Моти-Тетрис | [Google Fonts](https://fonts.google.com/specimen/Comfortaa), [SIL Open Font License 1.1](https://github.com/google/fonts/blob/main/ofl/comfortaa/OFL.txt) |
| Nunito, The Nunito Project Authors | Моти-Тетрис | [Google Fonts](https://fonts.google.com/specimen/Nunito), [SIL Open Font License 1.1](https://github.com/google/fonts/blob/main/ofl/nunito/OFL.txt) |

Подключения Google Fonts видны непосредственно в `index.html`, `prototype/index.html`, `release/index.html` и `mochi-tetris/index.html`. Файлы этих веб-шрифтов в репозиторий не скопированы; браузер запрашивает их у Google Fonts. Для презентации используется системный Arial; его TTF-файлы в репозиторий не добавлялись.

## Графика ОПТИМЫ

- Сцены мастерской, посетителей и поселений формируются программно из SVG-примитивов в [release/src/assets/](release/src/assets/): `pixels.ts`, `room.ts`, `visitor.ts`, `town.ts`. Их исходник находится в проекте.
- [release-screen.png](release/docs/release-screen.png) в README обозначен как снимок игры; изображение имеет размер 1440×900. [workshop-layout.svg](release/docs/workshop-layout.svg) — композиционная схема из документации, а не внешний спрайт для игрового движка.

## Изображения Моти-Тетриса

В готовый [HTML-бандл](mochi-tetris/index.html) встроены две уникальные JPEG-иллюстрации через data URL. Их C2PA-метаданные содержат указание `Created by Google Generative AI` и тип `trainedAlgorithmicMedia`.

| Иллюстрация | Размер | SHA-256 исходных JPEG-байтов |
|---|---|---|
| Кошка, чашка матча и сладость моти | 1024×1024 | `57352a42ee4384fd56e276eb1746fcdda83a0fceae2dba1fc64990b2dc26977b` |
| Фон с ветвями сакуры и персонажами-сладостями | 1376×768 | `b218153943e8c98a86a3d70f4004a4b91d94339cccec46357a71eba0f94a9c15` |

Источник по метаданным — **Google Generative AI**. Эти изображения относятся к Моти-Тетрису.

## Код и библиотеки

| Компонент | Назначение | Проект и лицензия |
|---|---|---|
| TypeScript | Типизация и проверка кода ОПТИМЫ | [Microsoft / TypeScript](https://github.com/microsoft/TypeScript), Apache-2.0 по package-lock.json |
| Vite | Dev-сервер и сборка | [Vite](https://github.com/vitejs/vite), MIT по package-lock.json |
| Vitest | Автотесты | [Vitest](https://github.com/vitest-dev/vitest), MIT по package-lock.json |
| React | Встроенная библиотека в готовом бандле Моти-Тетриса | [React](https://github.com/react/react), [MIT](https://github.com/react/react/blob/main/LICENSE) |
| Tailwind CSS | Стили готового бандла Моти-Тетриса; в CSS есть заголовок Tailwind CSS | [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss), [MIT](https://github.com/tailwindlabs/tailwindcss/blob/main/LICENSE) |
| Lucide | Иконки внутри Моти-Тетриса; в коде присутствуют фабрика и классы lucide | [Lucide](https://lucide.dev/), [ISC и сведения о производных Feather](https://lucide.dev/license) |

Точные установленные версии инструментов сборки и транзитивные зависимости зафиксированы в [package-lock.json](package-lock.json); лицензии установленных пакетов находятся в соответствующих каталогах `node_modules`. В актуальной ОПТИМЕ нет импорта React, Tailwind или Lucide: перечисленные встроенные библиотеки относятся к независимому Моти-Тетрису.

## Документация, презентация и учебные источники

- Предоставленные командой материалы курса зарегистрированы в [реестре источников](docs/design/references.md). Это учебные презентации о Пиявском, симплекс-методе, Лагранже, динамическом программировании и комбинировании методов. Не все перечисленные методы реализованы в игре.
- Дизайн-документ, презентация и сопутствующие материалы защиты подготовлены с помощью **ChatGPT / Codex**. Это фиксирует фактическую помощь в их подготовке, а не личную оценку участников о работе или учебном формате.
- Схемы презентации и проектного документа построены программно: [генератор диаграмм](docs/design/scripts/diagrams.py), [слайды](docs/presentation/scripts/build.mjs). Они не являются скриншотами схем из стороннего учебника.
- Формулы набраны в LaTeX и отрисованы установленным [Tectonic](https://tectonic-typesetting.github.io/); математическое начертание берётся из его TeX-набора. [LaTeX-исходник](docs/presentation/assets/formulas/formulas.tex) и [генератор PNG](docs/presentation/scripts/render-formulas.py) находятся в репозитории. PowerPoint подготовлен установленным инструментом `@oai/artifact-tool`; PDF экспортирован через LibreOffice. Эти инструменты не являются зависимостями игрового приложения.
