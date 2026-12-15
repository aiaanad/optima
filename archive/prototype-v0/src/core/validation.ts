import { soilValue } from './soil';
import { g } from './territory';
import type { ValidationInput, ValidationResult } from './types';

export function validate(inp: ValidationInput): ValidationResult {
  const budgetPass = inp.B_rem >= inp.F;
  const budget = budgetPass
    ? { pass: true }
    : { pass: false, reason: 'Не хватило на монтаж' };

  const positionPass = Math.abs(inp.x_best - inp.x_true) / inp.W <= inp.tol;
  const valuePass =
    Math.abs(inp.f_best - inp.f_min) <=
    inp.tol * Math.max(1, Math.abs(inp.f_min));
  const delta = inp.W / 1024;
  const slope =
    Math.abs(
      soilValue(inp.control, inp.x_best + delta) -
        soilValue(inp.control, inp.x_best - delta),
    ) /
    (2 * delta);
  const slopePass = slope <= 0.5 * inp.L;
  const accuracyPass = (positionPass || valuePass) && slopePass;
  const accuracy = accuracyPass
    ? { pass: true }
    : {
        pass: false,
        reason: slopePass ? 'Точка вне допуска' : 'Слишком крутой склон',
      };

  const inZone =
    inp.zone.left <= inp.x_best && inp.x_best <= inp.zone.right;
  const foundationPass = g(inp.x_best, inp.W, inp.phi) >= inp.g0;
  const environmentPass = inZone && foundationPass;
  const environment = environmentPass
    ? { pass: true }
    : {
        pass: false,
        reason: inZone ? 'Непригодный фундамент' : 'Вне зоны заказчика',
      };

  return {
    budget,
    accuracy,
    environment,
    allPass: budget.pass && accuracy.pass && environment.pass,
  };
}
