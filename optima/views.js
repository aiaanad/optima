import { TOL, cellWidth } from './algorithms.js';
import { stories } from './campaign.js';
import { formatNumber } from './format.js';

const displayDifficulty = (d) => ({ normal: 'Стандарт', hard: 'Сложно', expert: 'Эксперт' })[d];
const metric = (label, value) =>
  /* HTML */ `<div class="metric"><span>${label}</span><strong>${value}</strong></div>`;
const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

export function menuView(progress, seed) {
  return /* HTML */ `
    <section class="hero">
      <div>
        <p class="eyebrow">ПОЛЕВОЙ ТЕРМИНАЛ / ПРОТОКОЛ ВОССТАНОВЛЕНИЯ</p>
        <h1>
          Планета изменилась.<br /><span class="accent">Научите систему<br />искать заново.</span>
        </h1>
        <p>
          ОПТИМА продолжает искать воду по старым координатам. На Тетис-7 нужны новые скважины и
          площадки для колонии. Ваш инструмент — замеры, ваш ресурс — понимание двух методов
          оптимизации.
        </p>
        <div class="actions">
          <button class="primary" data-action="training">
            ${progress.training ? 'Повторить обучение' : 'Начать с обучения'} →</button
          ><button data-action="story" data-id="0">К экспедиции 01</button>
        </div>
      </div>
      <canvas
        class="hero-art"
        id="hero"
        aria-label="Разрез пустынной планеты и разведывательная станция"
      ></canvas>
    </section>
    <div class="notice">
      <b>Как устроена экспедиция.</b> Сначала выберите скважину методом Пиявского, затем уточните
      площадку сужением равномерной сетки. Это два самостоятельных упражнения в одном маршруте.
      Таймера и ограничения на число ходов нет.
    </div>
    <div class="section-heading">
      <h2>Пять маршрутов по Тетис-7</h2>
      <span class="muted">Пройдено ${progress.stories.length} / 5</span>
    </div>
    <section class="cards" aria-label="Сюжетные экспедиции">
      ${stories
        .map(
          (s, i) =>
            /* HTML */ ` <article class="card">
              <span class="number"
                >МАРШРУТ 0${i + 1} ${progress.stories.includes(i) ? '✓' : ''}</span
              >
              <h3>${s.name}</h3>
              <p>${s.desc}</p>
              <p>${displayDifficulty(s.difficulty)} · seed ${s.seed}</p>
              <button data-action="story" data-id="${i}">Открыть →</button>
            </article>`,
        )
        .join('')}
    </section>
    <form class="panel free" id="free-form">
      <div>
        <h3>Свободный полигон</h3>
        <p>
          Новые рельефы без конца кампании. Одинаковый seed и сложность дают одинаковое задание.
          Завершено: ${progress.free}.
        </p>
      </div>
      <label
        >Seed<input
          name="seed"
          type="number"
          min="0"
          max="4294967295"
          step="1"
          value="${seed}"
          required
      /></label>
      <label
        >Сложность<select name="difficulty">
          <option value="normal">Стандарт</option>
          <option value="hard">Сложно</option>
          <option value="expert">Эксперт</option>
        </select></label
      >
      <button class="primary" type="submit">Начать →</button>
    </form>
    <details class="notebook">
      <summary>Что нужно понимать перед запуском</summary>
      <ul class="check-list">
        <li>Меньшее значение функции означает меньшие затраты или риск.</li>
        <li>
          В обучении видны вычисления и рекомендации; в экспедиции доступны только замеры и общие
          формулы.
        </li>
        <li>
          Метод Пиявского даёт оценку ошибки при корректном L. Сужение сетки с отсечением областей —
          эвристика: глобальный минимум можно потерять.
        </li>
        <li>
          Выход в меню сбросит текущую попытку. Результаты завершённых занятий сохраняются в этом
          браузере.
        </li>
      </ul>
    </details>
  `;
}

function isTraining(session) {
  return session.mode === 'training';
}
function geoHintLevel(session) {
  return session.steps === 0 ? 1 : session.steps < 3 ? 2 : 3;
}
function lesson(session) {
  if (session.phase === 'result') return 'РАЗБОР ЭКСПЕДИЦИИ';
  if (!isTraining(session)) return 'САМОСТОЯТЕЛЬНАЯ ЭКСПЕДИЦИЯ';
  if (session.phase === 'geo')
    return `ОБУЧЕНИЕ ${geoHintLevel(session)} / 5 · ${['', 'Замер', 'Нижняя оценка', 'Условие остановки'][geoHintLevel(session)]}`;
  return `ОБУЧЕНИЕ ${session.rounds < 2 ? 4 : 5} / 5 · ${session.rounds < 2 ? 'Сетка и выбор областей' : 'Точность и ограничения'}`;
}
export function sessionView(session, { pendingMenu, message, messageKind }) {
  const { task, phase } = session;
  const title =
    session.mode === 'training'
      ? 'Подготовка инженера'
      : session.story !== null
        ? stories[session.story].name
        : 'Свободный полигон';
  return /* HTML */ `
    <div class="session-title">
      <div>
        <p class="eyebrow">${lesson(session)}</p>
        <h1>${title}</h1>
      </div>
      <span class="pill">SEED ${task.seed} · ${displayDifficulty(task.difficulty)}</span>
    </div>
    ${pendingMenu
      ? /* HTML */ `<div class="feedback error">
          Текущая попытка не сохраняется. Выйти к экспедициям?
          <div class="actions">
            <button data-action="confirm-menu">Выйти</button
            ><button data-action="stay">Продолжить занятие</button>
          </div>
        </div>`
      : ''}
    <nav class="phases" aria-label="Этапы экспедиции">
      <span class="phase ${phase === 'geo' ? 'active' : ''}">01 / ГЕОЛОГ</span
      ><span class="phase ${phase === 'grid' ? 'active' : ''}">02 / КАРТОГРАФ</span
      ><span class="phase ${phase === 'result' ? 'active' : ''}">03 / РАЗБОР</span>
    </nav>
    <div
      id="feedback"
      class="feedback ${messageKind}"
      role="status"
      aria-live="polite"
      ${message ? '' : 'hidden'}
    >
      ${escapeHtml(message)}
    </div>
    ${phase === 'result'
      ? resultView(session)
      : /* HTML */ `<div class="workspace">
          <div>
            ${plotPanel(session, phase)}${phase === 'geo' ? geoTable(session) : gridTable(session)}
          </div>
          <aside class="side">
            ${phase === 'geo' ? geoSidebar(session) : gridSidebar(session)}
          </aside>
        </div>`}
  `;
}

function plotPanel(session, phase) {
  const caption =
    phase === 'geo'
      ? 'Точки — реальные замеры. Неизмеренный рельеф скрыт.' +
        (isTraining(session) && geoHintLevel(session) >= 2
          ? ' Бирюзовая ломаная — нижняя оценка.'
          : '')
      : 'Каждая область показана отдельно в своём масштабе. Номера клеток соответствуют таблице. Выбранные клетки обведены бирюзовым; промежутки между областями исключены.';
  return /* HTML */ `<section class="panel view">
    <div class="view-header">
      <span>${phase === 'geo' ? 'РАЗРЕЗ ГРУНТА / 0–10 КМ' : 'КАРТА ПЛОЩАДОК / 10 × 10 КМ'}</span
      ><span>${phase === 'geo' ? 'МЕТОД ПИЯВСКОГО' : 'СУЖЕНИЕ РАВНОМЕРНОЙ СЕТКИ'}</span>
    </div>
    <canvas class="plot" id="plot" aria-label="${caption}"></canvas>
    <p class="caption">${caption}</p>
  </section>`;
}
function geoTable(session) {
  const hints = isTraining(session) && geoHintLevel(session) >= 2;
  const { geo } = session;
  return /* HTML */ `<section class="panel view data-panel">
    <h3>Выберите следующий интервал</h3>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Отрезок, км</th>
            <th>f слева</th>
            <th>f справа</th>
            ${hints ? '<th>R</th><th>x следующего замера</th>' : ''}
            <th>Действие</th>
          </tr>
        </thead>
        <tbody>
          ${geo.intervals
            .map(
              (v) =>
                /* HTML */ ` <tr class="${hints && v.R <= geo.lower + TOL ? 'hint' : ''}">
                  <td>${formatNumber(v.a.x)} — ${formatNumber(v.b.x)}</td>
                  <td>${formatNumber(v.a.f)}</td>
                  <td>${formatNumber(v.b.f)}</td>
                  ${hints
                    ? /* HTML */ `<td>${formatNumber(v.R)}</td>
                        <td>${formatNumber(v.x)}</td>`
                    : ''}
                  <td>
                    <button data-action="probe" data-id="${v.index}" data-focus="probe-${v.index}">
                      Бурить здесь
                    </button>
                  </td>
                </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </section>`;
}
function reference(geo) {
  return /* HTML */ `<details class="panel">
    <summary>Справочник метода</summary>
    ${geo
      ? /* HTML */ ` <p>
            Пиявский: функция на [0; 10] непрерывна, |f(x) − f(y)| ≤ L|x − y|. В паспорте задана
            достоверная верхняя граница L, её не нужно угадывать по пробам.
          </p>
          <pre class="formula">
R = (f(a) + f(b) − L·(b−a)) / 2
x = (a+b)/2 − (f(b)−f(a))/(2L)
Нижняя граница = min R
Разрыв = min замеров − min R
Стоп: разрыв ≤ ε</pre
          >
          <p>
            Выберите интервал с наименьшим R. Дрон делает замер в вычисленной точке x. При равных R
            допустим любой из таких интервалов.
          </p>`
      : /* HTML */ ` <p>
            Каждую оставленную область делим на N × N клеток и измеряем функцию в центре каждой
            клетки. Из всего набора сохраняем K клеток с наименьшими значениями. При равенстве на
            границе отбора допустим любой вариант.
          </p>
          <p>
            На следующем шаге каждая выбранная клетка делится отдельно. Стоп: ширина и высота всех
            текущих клеток не превышают h. Это пространственное разрешение, а не оценка ошибки
            функции.
          </p>
          <p>
            Отсечённая область может содержать глобальный минимум. Ни мелкая сетка, ни K > 1 не
            гарантируют его сохранение. Итоговая площадка — лучший из всех измеренных центров.
          </p>`}
  </details>`;
}
function geoSidebar(session) {
  const { geo, task, steps } = session;
  const level = geoHintLevel(session),
    hints = isTraining(session);
  return /* HTML */ `<section class="panel">
      <h3>Паспорт участка</h3>
      ${metric('Граница крутизны L', formatNumber(task.terrain.L) + ' МДж/км')}${metric(
        'Допустимая ошибка ε',
        task.epsilon + ' МДж',
      )}${metric('Лучший замер', formatNumber(geo.best.f) + ' МДж')}${metric(
        'Бурений после двух начальных',
        steps,
      )}${hints && level >= 2
        ? metric('Нижняя граница', formatNumber(geo.lower) + ' МДж')
        : ''}${hints && level >= 3 ? metric('Разрыв', formatNumber(geo.gap) + ' МДж') : ''}
    </section>
    <section class="panel instructions">
      <h3>${hints ? 'Задача урока' : 'Ваше решение'}</h3>
      ${hints && level === 1
        ? /* HTML */ `<p>
            По краям участка уже есть две пробы. Выберите единственный интервал в таблице: дрон
            сделает первый замер по методу Пиявского.
          </p>`
        : hints && level === 2
          ? /* HTML */ `<p>
              R — самая низкая возможная цена на интервале. Сравните оценки и выберите наименьшую.
              Янтарная полоса отмечает подходящие варианты. После двух выборов разберём остановку.
            </p>`
          : /* HTML */ `<p>
              Выберите интервал с наименьшей нижней оценкой R. Передайте результат Картографу, когда
              разница между лучшим замером и минимальным R станет не больше ε.
            </p>`}
      ${hints && level >= 3
        ? /* HTML */ `<pre class="formula">
            ${formatNumber(geo.best.f)} − (${formatNumber(geo.lower)}) = ${formatNumber(geo.gap)}
            ${geo.gap <= task.epsilon + TOL
              ? 'Условие остановки выполнено.'
              : 'Пока больше ε. Продолжайте поиск.'}
          </pre
          >`
        : ''}
      <p class="muted">
        Точку внутри выбранного интервала вычисляет дрон. Вы отвечаете за выбор интервала и момент
        остановки. Каждый ход — шаг алгоритма.
      </p>
      <button class="primary full" data-action="geo-stop">Завершить поиск скважины →</button>
    </section>
    ${reference(true)}`;
}
function gridTable(session) {
  const { cells, selected, task } = session;
  const hints = isTraining(session);
  const best = hints ? [...cells].sort((a, b) => a.f - b.f)[task.k - 1].f : null;
  return /* HTML */ `<section class="panel view data-panel">
    <h3>Сохраните ${task.k} лучшие клетки</h3>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Клетка</th>
            <th>Центр (x; y), км</th>
            <th>Риск</th>
            <th>Выбор</th>
          </tr>
        </thead>
        <tbody>
          ${cells
            .map(
              (c) =>
                /* HTML */ `<tr
                  class="${selected.includes(c.id) ? 'selected' : ''} ${hints && c.f <= best + TOL
                    ? 'hint'
                    : ''}"
                >
                  <td>№ ${c.id + 1}</td>
                  <td>${formatNumber(c.x)}; ${formatNumber(c.y)}</td>
                  <td>${formatNumber(c.f)}</td>
                  <td>
                    <button
                      data-action="select"
                      data-id="${c.id}"
                      data-focus="cell-${c.id}"
                      aria-pressed="${selected.includes(c.id)}"
                    >
                      ${selected.includes(c.id) ? '✓ Выбрана' : 'Выбрать'}
                    </button>
                  </td>
                </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </section>`;
}
function gridSidebar(session) {
  const { task, cells, selected, rounds, gridMeasurements } = session;
  const width = cellWidth(cells);
  return /* HTML */ `<section class="panel">
      <h3>Паспорт карты</h3>
      ${metric('Деление каждой области N × N', task.n + ' × ' + task.n)}${metric(
        'Сохранять клеток K',
        task.k,
      )}${metric('Требуемое разрешение h', task.resolution + ' км')}${metric(
        'Размер текущей клетки',
        formatNumber(width) + ' км',
      )}${metric('Просканировано сеток', rounds)}${metric(
        'Всего центров измерено',
        gridMeasurements,
      )}${metric('Выбрано клеток', selected.length + ' / ' + task.k)}
    </section>
    <section class="panel instructions">
      <h3>${isTraining(session) ? 'Задача урока' : 'Ваше решение'}</h3>
      <p>
        Сравните замеры в таблице. Выберите ровно ${task.k} клеток с наименьшим риском и уточните их
        отдельными сетками.
        ${isTraining(session) ? 'Подходящие клетки отмечены янтарной полосой.' : ''}
      </p>
      <p>
        Когда размер клетки станет не больше ${task.resolution} км, завершите поиск. Станция выберет
        лучший из всех измеренных центров.
      </p>
      <button class="full" data-action="refine" ${width <= task.resolution + TOL ? 'disabled' : ''}>
        Уточнить выбранные области
      </button>
      <div class="actions">
        <button class="primary full" data-action="grid-stop">Завершить поиск площадки →</button>
      </div>
      <p class="muted">
        Измерение всей сетки выполняется автоматически. Вы управляете отбором областей и остановкой,
        а не угадываете скрытые клетки.
      </p>
    </section>
    ${reference(false)}`;
}
function resultView(session) {
  const { task, geo, gridBest, history } = session;
  const geoError = geo.best.f - task.terrain.minimum.f;
  const mapError = gridBest.f - task.map.minimum.f;
  return /* HTML */ `<section class="result-banner">
      <p class="eyebrow">ПРОТОКОЛ ЗАВЕРШЁН</p>
      <h1>Оба метода отработаны.</h1>
      <p>
        Скважина найдена с гарантией ε при заданном L. Картограф достиг заданного пространственного
        разрешения. Это разные виды результата: мелкая сетка сама по себе не доказывает глобальную
        оптимальность площадки.
      </p>
      ${metric('Исправлений решений в этой попытке', session.mistakes)}${!session.persisted
        ? /* HTML */ `<p class="error">
            Браузер не разрешил сохранить результат. Он доступен до выхода со страницы.
          </p>`
        : ''}
      <div class="actions">
        <button class="primary" data-action="new">
          ${isTraining(session) ? 'К первой экспедиции' : 'Следующая экспедиция'} →</button
        ><button data-action="retry">Повторить тот же участок</button
        ><button data-action="menu">К маршрутам</button>
      </div>
    </section>
    <div class="result-grid">
      <section class="panel view">
        <div class="view-header">ГЕОЛОГ / РЕЛЬЕФ РАСКРЫТ</div>
        <canvas
          id="geo-result"
          class="plot"
          aria-label="Истинный рельеф и нижняя оценка метода Пиявского"
        ></canvas>
        <div class="panel">
          ${metric('L / допуск ε', formatNumber(task.terrain.L) + ' / ' + task.epsilon)}${metric(
            'Нижняя граница',
            formatNumber(geo.lower),
          )}${metric('Лучшая проба', formatNumber(geo.best.f) + ' МДж')}${metric(
            'Гарантированный разрыв',
            formatNumber(geo.gap) + ' ≤ ' + task.epsilon,
          )}${metric(
            'Точный минимум рельефа',
            formatNumber(task.terrain.minimum.f) + ' МДж',
          )}${metric('Фактическая ошибка', formatNumber(geoError) + ' МДж')}
          <p class="muted">
            <small
              >Полный рельеф состоит из линейных отрезков. Минимум точно достигается в одном из его
              узлов. Он раскрывается только здесь и не используется вместо критерия
              остановки.</small
            >
          </p>
        </div>
      </section>
      <section class="panel view">
        <div class="view-header">КАРТОГРАФ / КАРТА РАСКРЫТА</div>
        <canvas
          id="grid-result"
          class="plot"
          aria-label="Полная карта, найденная площадка и глобальный минимум"
        ></canvas>
        <div class="panel">
          ${metric(
            'Лучший центр за все сетки',
            '(' + formatNumber(gridBest.x) + '; ' + formatNumber(gridBest.y) + ')',
          )}${metric('Найденный риск', formatNumber(gridBest.f))}${metric(
            'Точный минимум карты',
            formatNumber(task.map.minimum.f),
          )}${metric('Разница с минимумом', formatNumber(mapError))}${metric(
            'Разрешение финальной сетки',
            formatNumber(cellWidth(session.cells)) + ' ≤ ' + task.resolution + ' км',
          )}${metric('Гарантия глобального минимума', 'Нет')}
          <p class="muted">
            <small
              >Карта — билинейная интерполяция узлов. Её минимум достигается в узле. Крест —
              глобальный минимум, круг — лучший измеренный центр. Отброшенную область нельзя вернуть
              обычным уточнением.</small
            >
          </p>
        </div>
      </section>
    </div>
    <details class="panel notebook">
      <summary>Журнал шагов и разбор ошибок</summary>
      <p>
        Неверных решений: ${session.mistakes}. Они не расходовали замеры: вы исправляли выбор до
        перехода к следующему шагу.
      </p>
      <ol class="log">
        ${history
          .map((h) =>
            h.kind === 'geo'
              ? /* HTML */ `<li>
                  Геолог: x = ${formatNumber(h.x)}, f = ${formatNumber(h.f)}; разрыв после замера =
                  ${formatNumber(h.gap)}.
                </li>`
              : /* HTML */ `<li>
                  Картограф, сетка ${h.round}: размер клетки ${formatNumber(h.width)} км, сохранено
                  ${h.regions.length} отдельных областей.
                </li>`,
          )
          .join('')}
      </ol>
      <p>
        Результаты Геолога не меняют карту Картографа. Связь между алгоритмами не заявляется: это
        два последовательных упражнения.
      </p>
    </details>`;
}
