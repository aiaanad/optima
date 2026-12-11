import { DecisionError } from './algorithms.js';
import { Session } from './session.js';
import { stories } from './campaign.js';
import { loadProgress, saveProgress, recordCompletion } from './progress.js';
import { menuView, sessionView } from './views.js';
import { drawHero, drawGeo, drawGrid, drawConnection } from './charts.js';
import { formatNumber } from './format.js';

export function mountApp(document, window) {
  const root = document.querySelector('#app');
  const menuButton = document.querySelector('#menu-button');
  // Чтение localStorage тоже может быть запрещено настройками браузера.
  let storage;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  const progress = loadProgress(storage);
  let session = null;
  let message = '';
  let messageKind = 'good';
  let pendingMenu = false;
  let renderedPhase = null;
  let resizeFrame;

  function newSeed() {
    const values = new Uint32Array(1);
    window.crypto.getRandomValues(values);
    return values[0];
  }

  function draw() {
    if (!session) {
      drawHero(document.getElementById('hero'));
    } else if (session.phase === 'geo') {
      drawGeo(document.getElementById('plot'), session, false);
    } else if (session.phase === 'grid') {
      drawGrid(document.getElementById('plot'), session, false);
      drawConnection(document.getElementById('connection-map'), session);
    } else {
      drawGeo(document.getElementById('geo-result'), session, true);
      drawGrid(document.getElementById('grid-result'), session, true);
    }
  }

  function render() {
    const samePhase = session && session.phase === renderedPhase;
    const table = root.querySelector('.table-wrap');
    const scroll = samePhase && table ? { top: table.scrollTop, left: table.scrollLeft } : null;
    const disclosures = samePhase
      ? [...root.querySelectorAll('details')].map((item) => item.open)
      : [];

    root.innerHTML = session
      ? sessionView(session, { pendingMenu, message, messageKind })
      : menuView(progress, newSeed());
    renderedPhase = session?.phase ?? null;

    const nextTable = root.querySelector('.table-wrap');
    if (scroll && nextTable) {
      nextTable.scrollTop = scroll.top;
      nextTable.scrollLeft = scroll.left;
    }
    root.querySelectorAll('details').forEach((item, index) => {
      item.open = disclosures[index] ?? false;
    });
    draw();
  }

  function start(mode, seed, difficulty, story = null) {
    session = new Session(mode, seed, difficulty, story);
    message = '';
    pendingMenu = false;
    renderedPhase = null;
    render();
    window.scrollTo({ top: 0 });
  }

  function openStory(id) {
    const story = stories[id];
    if (!story) throw new RangeError('Неизвестный маршрут');
    start('story', story.seed, story.difficulty, id);
  }

  function showMenu() {
    session = null;
    message = '';
    pendingMenu = false;
    render();
  }

  function requestMenu() {
    if (session && session.phase !== 'result') {
      pendingMenu = true;
      render();
      root.querySelector('[data-action="stay"]').focus();
    } else {
      showMenu();
    }
  }

  function nextExpedition() {
    if (session.mode === 'training') openStory(0);
    else if (session.mode === 'story' && session.story < stories.length - 1)
      openStory(session.story + 1);
    else start('free', newSeed(), session.task.difficulty);
  }

  function applyDecision(action, id) {
    switch (action) {
      case 'probe': {
        const sample = session.probe(id);
        message =
          session.mode === 'training'
            ? `Замер ${formatNumber(sample.x)} км: ${formatNumber(sample.f)} МДж. Нижняя оценка пересчитана.`
            : 'Замер выполнен. Обновите расчёты по новым данным.';
        break;
      }
      case 'well-select':
        session.chooseWell(id);
        message = 'Скважина выбрана для проекта. Проверьте её разрыв относительно нижней границы.';
        break;
      case 'revisit-geo':
        session.revisitGeologist();
        message =
          'Замеры грунта сохранены. Выберите другую скважину или продолжите поиск. Карта затрат будет пересчитана.';
        break;
      case 'geo-stop':
        session.finishGeologist();
        message = `Скважина (${formatNumber(session.well.x)}; 0) передана Картографу. Стоимость каждой площадки теперь включает трубу от этой точки.`;
        break;
      case 'select':
        session.toggleCell(id);
        message = '';
        break;
      case 'refine':
        session.refine();
        message = 'Каждая выбранная клетка уточнена отдельно. Сравните новые замеры.';
        break;
      case 'grid-stop':
        session.finish();
        recordCompletion(progress, session);
        session.persisted = saveProgress(storage, progress);
        message = '';
        break;
      default:
        throw new Error(`Неизвестное действие: ${action}`);
    }
  }

  function dispatch(action, id) {
    switch (action) {
      case 'training':
        start('training', 101, 'normal');
        return;
      case 'story':
        openStory(id);
        return;
      case 'menu':
        requestMenu();
        return;
      case 'confirm-menu':
        showMenu();
        return;
      case 'stay':
        pendingMenu = false;
        render();
        return;
      case 'retry':
        start(session.mode, session.task.seed, session.task.difficulty, session.story);
        return;
      case 'new':
        nextExpedition();
        return;
    }
    if (!session) return;
    const previousPhase = session.phase;
    messageKind = 'good';
    try {
      applyDecision(action, id);
    } catch (error) {
      // Не превращаем сбой программы или холста в «неверный ответ» студента.
      if (!(error instanceof DecisionError)) throw error;
      if (action !== 'select') session.mistakes++;
      message = error.message;
      messageKind = 'error';
    }
    render();
    if (previousPhase !== session.phase) window.scrollTo({ top: 0 });
  }

  function handleClick(event) {
    const button = event.target.closest('button[data-action]');
    if (!button || button.disabled) return;
    const { action, id, focus } = button.dataset;
    dispatch(action, Number(id));
    if (focus) root.querySelector(`[data-focus="${focus}"]`)?.focus({ preventScroll: true });
  }

  function handleChange(event) {
    if (event.target.id !== 'well-choice') return;
    dispatch('well-select', Number(event.target.value));
    document.getElementById('well-choice').focus({ preventScroll: true });
  }

  function handleSubmit(event) {
    if (event.target.id !== 'free-form') return;
    event.preventDefault();
    if (!event.target.reportValidity()) return;
    const data = new window.FormData(event.target);
    start('free', Number(data.get('seed')), data.get('difficulty'));
  }

  function handleUnload(event) {
    if (session && session.phase !== 'result') {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  function handleResize() {
    window.cancelAnimationFrame(resizeFrame);
    resizeFrame = window.requestAnimationFrame(draw);
  }

  root.addEventListener('click', handleClick);
  root.addEventListener('submit', handleSubmit);
  root.addEventListener('change', handleChange);
  menuButton.addEventListener('click', requestMenu);
  window.addEventListener('beforeunload', handleUnload);
  window.addEventListener('resize', handleResize);
  render();

  return function unmount() {
    root.removeEventListener('click', handleClick);
    root.removeEventListener('submit', handleSubmit);
    root.removeEventListener('change', handleChange);
    menuButton.removeEventListener('click', requestMenu);
    window.removeEventListener('beforeunload', handleUnload);
    window.removeEventListener('resize', handleResize);
    window.cancelAnimationFrame(resizeFrame);
  };
}
