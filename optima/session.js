import {
  DecisionError,
  TOL,
  generate,
  piyavskii,
  sampleInterval,
  subdivide,
  retain,
  cellWidth,
} from './algorithms.js';

// Состояние одной попытки. DOM, сохранение и оформление остаются за её пределами.
export class Session {
  constructor(mode, seed, difficulty, story = null) {
    if (!['training', 'story', 'free'].includes(mode)) throw new RangeError('Неизвестный режим');
    this.mode = mode;
    this.story = story;
    this.task = generate(seed, difficulty);
    const { terrain } = this.task;
    this.geo = piyavskii([terrain.knots[0], terrain.knots.at(-1)], terrain.L);
    this.phase = 'geo';
    this.steps = 0;
    this.mistakes = 0;
    this.history = [];
    this.regions = [{ x0: 0, x1: 10, y0: 0, y1: 10 }];
    this.cells = [];
    this.selected = [];
    this.rounds = 0;
    this.gridMeasurements = 0;
    this.gridBest = null;
    this.persisted = true;
  }

  #requirePhase(phase) {
    if (this.phase !== phase) throw new Error(`Действие недоступно на этапе ${this.phase}`);
  }

  probe(index) {
    this.#requirePhase('geo');
    const { terrain } = this.task;
    const next = sampleInterval(this.geo, index, terrain.evaluate, terrain.L);
    const x = this.geo.intervals[index].x;
    const sample = next.samples.find((point) => point.x === x);
    this.geo = next;
    this.steps++;
    this.history.push({ kind: 'geo', ...sample, gap: next.gap });
    return sample;
  }

  finishGeologist() {
    this.#requirePhase('geo');
    if (this.geo.gap > this.task.epsilon + TOL) {
      throw new DecisionError('Условие остановки не выполнено: разрыв больше допустимой ошибки ε.');
    }
    this.#scanGrid();
    this.phase = 'grid';
  }

  #scanGrid() {
    const cells = subdivide(this.regions, this.task.n, this.task.map.evaluate);
    this.cells = cells;
    this.gridMeasurements += cells.length;
    for (const cell of cells) {
      if (!this.gridBest || cell.f < this.gridBest.f) this.gridBest = { ...cell };
    }
    this.selected = [];
    this.rounds++;
  }

  toggleCell(id) {
    this.#requirePhase('grid');
    if (!this.cells.some((cell) => cell.id === id)) throw new RangeError('Неизвестная клетка');
    const index = this.selected.indexOf(id);
    if (index !== -1) {
      this.selected.splice(index, 1);
    } else {
      if (this.selected.length === this.task.k) {
        throw new DecisionError(`Уже выбрано ${this.task.k} клеток. Снимите отметку для замены.`);
      }
      this.selected.push(id);
    }
  }

  refine() {
    this.#requirePhase('grid');
    if (cellWidth(this.cells) <= this.task.resolution + TOL) {
      throw new DecisionError('Требуемое разрешение достигнуто. Завершите поиск площадки.');
    }
    const regions = retain(this.cells, this.selected, this.task.k);
    this.history.push({ kind: 'grid', round: this.rounds, width: cellWidth(this.cells), regions });
    this.regions = regions;
    this.#scanGrid();
  }

  finish() {
    this.#requirePhase('grid');
    if (cellWidth(this.cells) > this.task.resolution + TOL) {
      throw new DecisionError('Сетка ещё слишком крупная. Сравните размер клетки с разрешением h.');
    }
    this.phase = 'result';
  }
}
