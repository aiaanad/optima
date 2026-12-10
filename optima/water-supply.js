// Скважина находится на краю карты в (well.x, 0). Трубу ведём по двум
// прямолинейным магистралям: сначала вдоль края, затем к площадке.
export function connectWaterSupply(ground, well, pipeRate) {
  if (!Number.isFinite(well.x) || well.x < 0 || well.x > 10 || !Number.isFinite(well.f)) {
    throw new RangeError('Некорректная скважина');
  }
  if (!Number.isFinite(pipeRate) || pipeRate <= 0) throw new RangeError('Некорректная цена трубы');
  const source = { x: well.x, f: well.f };

  function breakdown(x, y) {
    const foundation = ground.evaluate(x, y);
    const pipeLength = Math.abs(x - source.x) + y;
    const pipe = pipeRate * pipeLength;
    return {
      foundation,
      pipeLength,
      pipe,
      drilling: source.f,
      total: source.f + foundation + pipe,
    };
  }
  const evaluate = (x, y) => breakdown(x, y).total;

  // На каждой исходной клетке грунт билинеен. |x - well.x| добавляет излом
  // при x = well.x: разделяем клетки этой линией и проверяем все вершины.
  // Поэтому эталон точный и для скважины между узлами исходной карты.
  const n = ground.values.length - 1;
  const coordinates = Array.from({ length: n + 1 }, (_, i) => (i * 10) / n);
  const xs = [...new Set([...coordinates, source.x])];
  let minimum = { x: 0, y: 0, f: Infinity };
  let maximum = -Infinity;
  for (const x of xs)
    for (const y of coordinates) {
      const f = evaluate(x, y);
      if (f < minimum.f) minimum = { x, y, f };
      maximum = Math.max(maximum, f);
    }

  return { well: source, pipeRate, breakdown, evaluate, minimum, maximum };
}
