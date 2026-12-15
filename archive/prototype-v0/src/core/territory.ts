export function g(x: number, W: number, phi: number): number {
  return 100 * (0.5 + 0.5 * Math.sin((2 * Math.PI * x) / W + phi));
}
