/** Explorer 中显示的徽标；VSCode 限制徽标最多 2 个字符。 */
export const SVG_BADGE = '[]';
export const SVG_BADGE_TOOLTIP = 'SVG file';

/**
 * 判断是否是 SVG 文件路径。
 *
 * 只看文件名后缀，不看内容；目录不会被传入（Explorer 只对文件调用
 * FileDecorationProvider），但这里仍按“路径的最后一段”判断，避免
 * 目录名恰好以 .svg 结尾时误判。
 */
export function isSvgPath(fsPath: string): boolean {
  const normalized = fsPath.replace(/\\/g, '/');
  const separator = normalized.lastIndexOf('/');
  const baseName = separator >= 0 ? normalized.slice(separator + 1) : normalized;
  return baseName.length > 4 && baseName.toLowerCase().endsWith('.svg');
}
