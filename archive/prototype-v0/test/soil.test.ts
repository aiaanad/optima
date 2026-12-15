import { describe, expect, it } from 'vitest';
import { buildSoil, soilValue } from '../src/core/soil';
import { mulberry32 } from '../src/core/rng';
import { g } from '../src/core/territory';

describe('seeded terrain and territory functions', () => {
  it('produces the same RNG sequence for the same seed', () => {
    const first = mulberry32(42);
    const second = mulberry32(42);

    expect(Array.from({ length: 5 }, () => first())).toEqual(
      Array.from({ length: 5 }, () => second()),
    );
  });

  it('builds a soil model whose global sampled minimum is 10', () => {
    const soil = buildSoil(42, 1, 100);

    expect(soil.control).toHaveLength(17);
    expect(soil.f_min).toBeCloseTo(10, 9);
    expect(soilValue(soil.control, soil.x_true)).toBeCloseTo(soil.f_min, 9);
  });

  for (const tier of [1, 2, 3] as const) {
    it(`applies the terrain minima and slope bound for tier ${tier}`, () => {
      const soil = buildSoil(42, tier, 100);
      const secondaryMinima = soil.control.filter(({ y }) => y === 30);

      expect(secondaryMinima.length).toBeGreaterThanOrEqual(1);
      expect(secondaryMinima.length).toBeLessThanOrEqual(2);
      expect(soil.L).toBeGreaterThanOrEqual(0.01);
      const physicalPoints = soil.control.slice(0, -1);
      for (let i = 0; i < physicalPoints.length; i += 1) {
        const point = physicalPoints[i];
        if (point?.y !== 30) {
          continue;
        }
        const previous = physicalPoints[(i + physicalPoints.length - 1) % physicalPoints.length];
        const next = physicalPoints[(i + 1) % physicalPoints.length];
        expect(previous?.y).toBeGreaterThan(30);
        expect(next?.y).toBeGreaterThan(30);
      }
    });
  }

  it('linearly interpolates and clamps soil values to its domain', () => {
    const control = [
      { x: 0, y: 0 },
      { x: 10, y: 20 },
    ];

    expect(soilValue(control, 5)).toBeCloseTo(10, 9);
    expect(soilValue(control, -1)).toBe(0);
    expect(soilValue(control, 11)).toBe(20);
  });

  it('computes foundation suitability', () => {
    expect(g(0, 100, 0)).toBeCloseTo(50, 9);
    expect(g(50, 100, 0)).toBeCloseTo(50, 9);
  });
});
