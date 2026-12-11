export const ECON = {
  START_CREDITS: 100,
  C_MAP: 5,
  P0: 10,
  ALPHA: 0.1,
  BETA: 0.2,
  EPS: 0.5,
  FAIL_RATIO: 0.2,
  SAVINGS_RATIO: 0.5,
} as const;

export function computeReward(
  fixed: number,
  bRem: number,
  F: number,
  fail: boolean,
): number {
  return fail
    ? -ECON.FAIL_RATIO * fixed
    : fixed + ECON.SAVINGS_RATIO * Math.max(0, bRem - F);
}
