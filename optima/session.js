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
import { connectWaterSupply } from './water-supply.js';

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
    this.wellCandidate = null;
    this.well = null;
    this.supplyMap = null;
    this.alternatives = [];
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

  get proposedWell() {
    return this.wellCandidate ?? this.geo.best;
  }

  get wellGap() {
    return Math.max(0, this.proposedWell.f - this.geo.lower);
  }

  chooseWell(x) {
    this.#requirePhase('geo');
    const sample = this.geo.samples.find((point) => point.x === x);
    if (!sample) throw new RangeError('Выберите измеренную скважину');
    this.wellCandidate = { ...sample };
  }

  finishGeologist() {
    this.#requirePhase('geo');
    if (this.wellGap > this.task.epsilon + TOL) {
      throw new DecisionError(
        'Условие остановки не выполнено: разрыв выбранной скважины больше допустимой ошибки ε.',
      );
    }
    this.well = { ...this.proposedWell };
    this.supplyMap = connectWaterSupply(this.task.map, this.well, this.task.pipeRate);
    this.regions = [{ x0: 0, x1: 10, y0: 0, y1: 10 }];
    this.gridBest = null;
    this.gridMeasurements = 0;
    this.rounds = 0;
    this.#scanGrid();
    this.phase = 'grid';
  }

  #scanGrid() {
    const cells = subdivide(this.regions, this.task.n, this.supplyMap.evaluate).map((cell) => ({
      ...cell,
      ...this.supplyMap.breakdown(cell.x, cell.y),
    }));
    this.cells = cells;
    this.gridMeasurements += cells.length;
    for (const cell of cells) {
      if (!this.gridBest || cell.f < this.gridBest.f) this.gridBest = { ...cell };
    }
    this.selected = [];
    this.rounds++;
  }

  revisitGeologist() {
    this.#requirePhase('grid');
    this.alternatives.push({
      well: { ...this.well },
      site: { ...this.gridBest },
      width: cellWidth(this.cells),
      rounds: this.rounds,
    });
    this.wellCandidate = { ...this.well };
    this.supplyMap = null;
    this.cells = [];
    this.selected = [];
    this.gridBest = null;
    this.phase = 'geo';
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
    this.history.push({
      kind: 'grid',
      round: this.rounds,
      width: cellWidth(this.cells),
      regions,
      wellX: this.well.x,
    });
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
