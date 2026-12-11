import { describe, expect, it } from 'vitest';
import { validate } from '../src/core/validation';

const idealInput = {
  B_rem: 30,
  F: 30,
  x_best: 50,
  f_best: 10,
  W: 100,
  tol: 0.1,
  x_true: 50,
  f_min: 10,
  L: 0.2,
  control: [
    { x: 0, y: 20 },
    { x: 50, y: 10 },
    { x: 100, y: 20 },
  ],
  zone: { left: 0, right: 100 },
  g0: 50,
  phi: 0,
};

describe('validation', () => {
  it('passes the budget check when remaining budget equals installation cost', () => {
    expect(validate(idealInput).budget.pass).toBe(true);
  });

  it('returns the installation reason when the budget is insufficient', () => {
    const result = validate({ ...idealInput, B_rem: 29 });

    expect(result.budget).toEqual({
      pass: false,
      reason: 'Не хватило на монтаж',
    });
  });

  it('passes all checks for an ideal point', () => {
    expect(validate(idealInput).allPass).toBe(true);
  });

  it('rejects a steep point even when its position and value are within tolerance', () => {
    const result = validate({
      ...idealInput,
      x_best: 49,
    });

    expect(result.accuracy).toEqual({
      pass: false,
      reason: 'Слишком крутой склон',
    });
  });

  it('reports the environment failure reason for a point outside the client zone', () => {
    const result = validate({
      ...idealInput,
      zone: { left: 60, right: 100 },
    });

    expect(result.environment).toEqual({
      pass: false,
      reason: 'Вне зоны заказчика',
    });
  });
});
