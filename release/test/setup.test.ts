import { expect, it } from 'vitest';
import { createRng } from '../../prototype/src/core/rng';
it('одинаковый seed воспроизводит поток', () => {
  const a = createRng(42),
    b = createRng(42);
  for (let i = 0; i < 100; i++) expect(a()).toBe(b());
});
