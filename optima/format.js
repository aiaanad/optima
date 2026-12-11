export function formatNumber(value, digits = 9) {
  return Number(value.toFixed(digits)).toString();
}
