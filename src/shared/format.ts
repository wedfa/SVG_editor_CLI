/** 终端与 SVG 共用的数字格式：去掉浮点噪声，整数不带小数点。 */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return String(value);
  }
  const normalized = Math.round(value * 1_000_000) / 1_000_000;
  return Object.is(normalized, -0) ? '0' : String(normalized);
}
