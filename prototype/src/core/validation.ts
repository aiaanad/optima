import { evaluateProfileAlongCurve } from './aco';
import { isInsideIntervals } from './geologist';
import { cellCenter, summarizeRegion } from './terrain';
import type {
  AcoState,
  AnnealingState,
  GridCell,
  Interval,
  OrderGroundTruth,
  OrderPublicState,
  ValidationResult,
} from './types';

export interface ValidateOrderInput {
  order: OrderPublicState;
  truth: OrderGroundTruth;
  B_rem: number;
  padCell: GridCell | null;
  aco: AcoState | null;
  keptD_j: Interval[];
  s_best: number;
  f_best: number;
  boreholes: number;
  annealing: AnnealingState | null;
}

export function validateOrder(input: ValidateOrderInput): ValidationResult {
  const { order, truth, B_rem, padCell, aco, keptD_j, s_best, f_best, boreholes, annealing } =
    input;

  // 1. Budget (accounting for viscous pipe surcharge)
  const surcharge = aco?.pipeSurcharge ?? 0;
  const effectiveRem = Number((B_rem - surcharge).toFixed(2));
  const budgetPass = effectiveRem + 1e-9 >= order.F;
  const budget = budgetPass
    ? { pass: true }
    : {
        pass: false,
        reason:
          surcharge > 0
            ? `Не хватило на монтаж (${B_rem.toFixed(1)} − ${surcharge} переплата за грунт < ${order.F})`
            : `Не хватило на монтаж (${B_rem.toFixed(1)} < ${order.F})`,
      };

  // 2. Accuracy (Piyavskii)
  let accuracy: { pass: boolean; reason?: string };
  if (boreholes === 0 || !Number.isFinite(f_best) || truth.pathCurve.length < 2) {
    accuracy = { pass: false, reason: 'Бурение не выполнено' };
  } else {
    const posPass = Math.abs(s_best - truth.s_true) / order.W <= order.tol;
    const valPass =
      Math.abs(f_best - truth.f_min) <= order.tol * Math.max(1, Math.abs(truth.f_min));
    const delta = order.W / 512;
    const fPlus = evaluateProfileAlongCurve(
      truth.pathCurve,
      truth.costField,
      Math.min(order.W, s_best + delta),
      order.W,
    );
    const fMinus = evaluateProfileAlongCurve(
      truth.pathCurve,
      truth.costField,
      Math.max(0, s_best - delta),
      order.W,
    );
    const slope = Math.abs(fPlus - fMinus) / (2 * delta);
    const slopePass = slope <= 0.55 * Math.max(0.25, truth.L_path);

    if (!slopePass) {
      accuracy = { pass: false, reason: 'Слишком крутой склон в точке опоры' };
    } else if (!posPass && !valPass) {
      accuracy = { pass: false, reason: 'Точка бурения слишком далеко от оптимума' };
    } else {
      accuracy = { pass: true };
    }
  }

  // 3. Environment (Cartographer 32x32 + ACO)
  let environment: { pass: boolean; reason?: string };
  if (!padCell) {
    environment = { pass: false, reason: 'Не выбрана площадка террасы' };
  } else if (!aco || aco.bestPathPoints.length < 2) {
    environment = { pass: false, reason: 'Трасса ACO не проложена до площадки' };
  } else {
    const pCenter = cellCenter(padCell);
    const inZone = pCenter.x >= order.zone.left && pCenter.x <= order.zone.right;
    const sum = summarizeRegion(truth, padCell.x0, padCell.x1, padCell.y0, padCell.y1);
    const isCleanPad = !sum.allRock && !sum.anyRock && sum.minG >= order.g0;
    const inKept = isInsideIntervals(s_best, keptD_j);

    if (!inZone) {
      environment = { pass: false, reason: 'Площадка вне зоны заказчика' };
    } else if (sum.allRock) {
      environment = { pass: false, reason: 'Площадка на сплошной скале' };
    } else if (sum.anyRock) {
      environment = {
        pass: false,
        reason: `Внутри клетки скрытая скала (мин. G=${sum.minG}) — нужно сужение 2×2`,
      };
    } else if (!isCleanPad) {
      environment = {
        pass: false,
        reason: `Непригодный грунт (мин. G=${sum.minG} < ${order.g0})`,
      };
    } else if (!inKept) {
      environment = { pass: false, reason: 'Опора вне допущенных интервалов трассы' };
    } else {
      environment = { pass: true };
    }
  }

  // 4. Layout (Simulated Annealing settled & cooled)
  let layout: { pass: boolean; reason?: string };
  if (!annealing) {
    layout = { pass: false, reason: 'Раскладка террасы не выполнена' };
  } else if (annealing.temperature > 8 + 1e-9) {
    layout = {
      pass: false,
      reason: `Схема не остужена (T=${annealing.temperature} > 8) — остудите до сдачи`,
    };
  } else if (annealing.currentEnergy > order.targetEnergy + 1e-9) {
    layout = {
      pass: false,
      reason: `Слабая сборка террасы (нагрузка ${annealing.currentEnergy} > цели ${order.targetEnergy})`,
    };
  } else {
    layout = { pass: true };
  }

  return {
    budget,
    accuracy,
    environment,
    layout,
    allPass: budget.pass && accuracy.pass && environment.pass && layout.pass,
  };
}
