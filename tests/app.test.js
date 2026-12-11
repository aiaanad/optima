import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { mountApp } from '../optima/app.js';
import {
  generate,
  piyavskii,
  sampleInterval,
  subdivide,
  retain,
  cellWidth,
} from '../optima/algorithms.js';
import { stories } from '../optima/campaign.js';
import { connectWaterSupply } from '../optima/water-supply.js';

const html = await readFile(new URL('../optima/index.html', import.meta.url), 'utf8');
const key = 'optima_trainer_v3';

function mount(t, { saved, blockedStorage = false, canvas = true } = {}) {
  const dom = new JSDOM(html, { url: 'http://localhost/optima/', pretendToBeVisual: true });
  const { window } = dom;
  const errors = [];
  window.addEventListener('error', (event) => {
    errors.push(event.error);
    event.preventDefault();
  });
  window.scrollTo = () => {};
  window.HTMLCanvasElement.prototype.getBoundingClientRect = () => ({ width: 700, height: 350 });
  // jsdom реализует DOM, но не рисование. Заглушаем только контекст холста.
  const context = {
    scale() {},
    beginPath() {},
    stroke() {},
    fill() {},
    setLineDash() {},
    fillRect: finiteCoordinates,
    strokeRect: finiteCoordinates,
    moveTo: finiteCoordinates,
    lineTo: finiteCoordinates,
    arc: finiteCoordinates,
    fillText(_text, ...coordinates) {
      finiteCoordinates(...coordinates);
    },
  };
  window.HTMLCanvasElement.prototype.getContext = () => (canvas ? context : null);
  if (saved !== undefined)
    window.localStorage.setItem(key, typeof saved === 'string' ? saved : JSON.stringify(saved));
  if (blockedStorage)
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Storage disabled');
      },
    });
  const unmount = mountApp(window.document, window);
  t.after(() => {
    unmount();
    window.close();
  });
  const root = window.document.querySelector('#app');
  return {
    root,
    window,
    get text() {
      return root.textContent;
    },
    get feedback() {
      return root.querySelector('#feedback')?.textContent ?? '';
    },
    click(action, id) {
      const selector = `[data-action="${action}"]${id === undefined ? '' : `[data-id="${id}"]`}`;
      const button = root.querySelector(selector);
      assert.ok(button, `Отсутствует кнопка ${selector}`);
      assert.equal(button.disabled, false, `Кнопка ${action} отключена`);
      button.click();
      assert.deepEqual(errors, [], 'Обработчик выбросил ошибку');
    },
    progress() {
      return JSON.parse(window.localStorage.getItem(key));
    },
    menu() {
      window.document.querySelector('#menu-button').click();
    },
    chooseWell(x) {
      const choice = root.querySelector('#well-choice');
      choice.value = String(x);
      choice.dispatchEvent(new window.Event('change', { bubbles: true }));
      assert.deepEqual(errors, []);
    },
    submit(seed, difficulty) {
      const form = root.querySelector('#free-form');
      form.elements.seed.value = seed;
      form.elements.difficulty.value = difficulty;
      form.requestSubmit();
      assert.deepEqual(errors, []);
    },
  };
}
function finiteCoordinates(...values) {
  assert.ok(
    values.every((value) => Number.isFinite(value)),
    'Некорректная координата рисунка',
  );
}
function playGeo(ui, task, training = false) {
  let state = piyavskii([task.terrain.knots[0], task.terrain.knots.at(-1)], task.terrain.L);
  ui.click('geo-stop');
  assert.match(ui.feedback, /Условие остановки не выполнено/);
  while (state.gap > task.epsilon + 1e-7) {
    ui.click('probe', state.next.index);
    state = sampleInterval(state, state.next.index, task.terrain.evaluate, task.terrain.L);
  }
  if (training) assert.ok(ui.root.querySelector('tr.hint'));
  else assert.equal(ui.root.querySelector('tr.hint'), null);
  ui.click('geo-stop');
  ui.supplyMap = connectWaterSupply(task.map, state.best, task.pipeRate);
  assert.match(ui.text, /Сохраните .* лучшие клетки/);
}
function playGrid(ui, task) {
  let regions = [{ x0: 0, x1: 10, y0: 0, y1: 10 }];
  let cells = subdivide(regions, task.n, ui.supplyMap.evaluate);
  ui.click('grid-stop');
  assert.match(ui.feedback, /Сетка ещё слишком крупная/);
  ui.click('refine');
  assert.match(ui.feedback, /K разных клеток/);
  while (cellWidth(cells) > task.resolution) {
    const ids = [...cells]
      .sort((a, b) => a.f - b.f)
      .slice(0, task.k)
      .map((cell) => cell.id);
    for (const id of ids) ui.click('select', id);
    ui.click('refine');
    regions = retain(cells, ids, task.k);
    cells = subdivide(regions, task.n, ui.supplyMap.evaluate);
  }
  assert.equal(ui.root.querySelector('[data-action="refine"]').disabled, true);
  ui.click('grid-stop');
  assert.match(ui.text, /Оба метода отработаны/);
  assert.match(ui.text, /Гарантия глобального минимума/);
}
test('Обучение: постепенные подсказки, полный цикл и сохранение', (t) => {
  const ui = mount(t);
  ui.click('training');
  assert.equal(ui.root.querySelector('tr.hint'), null);
  const task = generate(101);
  playGeo(ui, task, true);
  playGrid(ui, task);
  assert.equal(ui.progress().training, true);
  ui.click('new');
  assert.match(ui.text, /Дюнное плато/);
  assert.equal(ui.root.querySelector('tr.hint'), null);
});
test('Основной режим: пять маршрутов завершаются без раскрытия подсказок', (t) => {
  for (const [index, story] of stories.entries()) {
    const ui = mount(t);
    ui.click('story', index);
    assert.equal(ui.root.querySelector('tr.hint'), null);
    assert.ok(!ui.root.querySelector('thead').textContent.includes('R'));
    const task = generate(story.seed, story.difficulty);
    playGeo(ui, task);
    assert.equal(ui.root.querySelector('tr.hint'), null);
    playGrid(ui, task);
    assert.deepEqual(ui.progress().stories, [index]);
    ui.click('retry');
    assert.match(ui.text, new RegExp(`SEED ${story.seed}`));
  }
});
test('Полигон: настоящая отправка формы принимает seed 0 и сложность', (t) => {
  const ui = mount(t);
  ui.submit('0', 'hard');
  assert.match(ui.text, /SEED 0/);
  assert.match(ui.text, /Сложно/);
  const task = generate(0, 'hard');
  playGeo(ui, task);
  playGrid(ui, task);
  assert.equal(ui.progress().free, 1);
});
test('Полигон: нецелой seed и seed вне диапазона отклоняются формой', (t) => {
  const ui = mount(t);
  for (const seed of ['-1', '0.5', '4294967296', '']) {
    ui.submit(seed, 'normal');
    assert.ok(ui.root.querySelector('#free-form'));
  }
});
test('Повреждённое и недоступное хранилище не мешают занятию', (t) => {
  const corrupt = mount(t, { saved: '{invalid json' });
  assert.match(corrupt.text, /Пройдено 0 \/ 5/);
  const malformed = mount(t, {
    saved: { stories: ['<script>', -1, 4, 4], free: -5, training: 'true' },
  });
  assert.match(malformed.text, /Пройдено 1 \/ 5/);
  assert.match(malformed.text, /Завершено: 0/);
  const blocked = mount(t, { blockedStorage: true });
  blocked.click('training');
  playGeo(blocked, generate(101), true);
  playGrid(blocked, generate(101));
  assert.match(blocked.text, /Браузер не разрешил сохранить результат/);
});
test('Выбор клетки сохраняет фокус, прокрутку таблицы и открытый справочник', (t) => {
  const ui = mount(t);
  ui.click('training');
  playGeo(ui, generate(101), true);
  ui.root.querySelector('details').open = true;
  ui.root.querySelector('.table-wrap').scrollTop = 90;
  ui.root.querySelector('.table-wrap').scrollLeft = 40;
  ui.click('select', 5);
  assert.equal(ui.window.document.activeElement.dataset.focus, 'cell-5');
  assert.equal(ui.root.querySelector('details').open, true);
  assert.equal(ui.root.querySelector('.table-wrap').scrollTop, 90);
  assert.equal(ui.root.querySelector('.table-wrap').scrollLeft, 40);
  assert.equal(ui.root.querySelector('[data-id="5"]').getAttribute('aria-pressed'), 'true');
});
test('Отмена выхода сохраняет занятие, подтверждение возвращает меню', (t) => {
  const ui = mount(t);
  ui.click('training');
  ui.click('probe', 0);
  const before = ui.text;
  ui.menu();
  assert.equal(ui.window.document.activeElement.dataset.action, 'stay');
  ui.click('stay');
  assert.equal(ui.text, before);
  ui.menu();
  ui.click('confirm-menu');
  assert.ok(ui.root.querySelector('#free-form'));
});
test('Отсутствие Canvas 2D не ломает доступные в HTML упражнения', (t) => {
  const ui = mount(t, { canvas: false });
  ui.click('training');
  playGeo(ui, generate(101), true);
  playGrid(ui, generate(101));
});

test('Справочник сохраняет отдельные строки формул; пустое сообщение скрыто', (t) => {
  const ui = mount(t);
  ui.click('training');
  assert.equal(ui.root.querySelector('#feedback').hidden, true);
  const formula = ui.root.querySelector('.formula').textContent;
  assert.match(formula, /\/ 2\nx =/);
  assert.equal(formula.split('\n').length, 5);
  ui.click('geo-stop');
  assert.equal(ui.root.querySelector('#feedback').hidden, false);
});

test('Игрок меняет скважину через интерфейс: карта затрат пересчитывается на том же грунте', (t) => {
  const ui = mount(t);
  ui.submit('0', 'normal');
  const task = generate(0);
  let state = piyavskii([task.terrain.knots[0], task.terrain.knots.at(-1)], task.terrain.L);
  for (let i = 0; i < 13; i++) {
    ui.click('probe', state.next.index);
    state = sampleInterval(state, state.next.index, task.terrain.evaluate, task.terrain.L);
  }
  const candidates = state.samples.filter((p) => p.f - state.lower <= task.epsilon + 1e-7);
  ui.chooseWell(candidates[0].x);
  ui.click('geo-stop');
  const original = ui.root.querySelector('tbody').textContent;
  ui.click('select', 0);
  assert.ok(ui.root.querySelector('#connection-map'));
  ui.click('revisit-geo');
  assert.equal(ui.root.querySelector('#well-choice').value, String(candidates[0].x));
  ui.chooseWell(candidates.at(-1).x);
  ui.click('geo-stop');
  assert.notEqual(ui.root.querySelector('tbody').textContent, original);
  assert.equal(ui.root.querySelectorAll('button[aria-pressed="true"]').length, 0);
  assert.equal(ui.root.querySelectorAll('tr.hint').length, 0);
  ui.supplyMap = connectWaterSupply(task.map, candidates.at(-1), task.pipeRate);
  playGrid(ui, task);
  assert.match(ui.text, /Сравнение проектов/);
  assert.match(ui.text, /черновик/);
});
