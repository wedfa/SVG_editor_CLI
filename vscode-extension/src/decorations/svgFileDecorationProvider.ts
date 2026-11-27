import * as vscode from 'vscode';

import { isSvgPath, SVG_BADGE, SVG_BADGE_TOOLTIP } from '../core/fileDecoration';

/**
 * 给 .svg 文件追加 Explorer 徽标。
 *
 * 这是 VSCode 文件装饰机制的扩展点：扩展只提供「文件 → 装饰」的映射，
 * 什么时候画、画在哪、用主题的哪种颜色都由 VSCode 决定，文件名和内容
 * 完全不受影响。
 */
export class SvgFileDecorationProvider implements vscode.FileDecorationProvider {
  private readonly decoration = new vscode.FileDecoration(SVG_BADGE, SVG_BADGE_TOOLTIP);

  provideFileDecoration(uri: vscode.Uri): vscode.FileDecoration | undefined {
    if (uri.scheme !== 'file') return undefined;
    return isSvgPath(uri.fsPath) ? this.decoration : undefined;
  }
}
