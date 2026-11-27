import * as vscode from 'vscode';

import { SvgFileDecorationProvider } from './decorations/svgFileDecorationProvider';
import { SVG_DOCUMENT_SELECTOR, SvgOutlineProvider } from './outline/svgOutlineProvider';

/**
 * 插件入口：只做注册，不做业务。
 *
 * VSCode 负责决定何时调用 provideFileDecoration / provideDocumentSymbols，
 * 扩展通过 context.subscriptions 把注册结果交还给 VSCode，停用或卸载时
 * 由 VSCode 统一释放。
 */
export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.window.registerFileDecorationProvider(new SvgFileDecorationProvider()),
    vscode.languages.registerDocumentSymbolProvider(SVG_DOCUMENT_SELECTOR, new SvgOutlineProvider()),
  );
}

export function deactivate(): void {
  // 所有资源都在 context.subscriptions 中，无需额外清理。
}
