import * as vscode from 'vscode';

import { buildSymbols, type OutlineSymbol } from '../core/outlineSymbols';
import { parseSvgOutline } from '../core/svgOutline';

/** 按扩展名匹配，不依赖文件被识别成哪种语言。 */
export const SVG_DOCUMENT_SELECTOR: vscode.DocumentSelector = [{ pattern: '**/*.svg' }];

/**
 * 把 SVG 的 XML 结构映射到 VSCode 原生大纲。
 *
 * 大纲的刷新由 VSCode 负责：文档内容变化后它会重新调用
 * provideDocumentSymbols，因此这里每次都用最新文本重新解析，不做缓存。
 */
export class SvgOutlineProvider implements vscode.DocumentSymbolProvider {
  provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
    const text = document.getText();
    try {
      const outline = parseSvgOutline(text);
      const symbols = buildSymbols(outline, {
        positionAt: (offset: number) =>
          document.positionAt(Math.min(Math.max(offset, 0), text.length)),
      });
      return toDocumentSymbols(symbols);
    } catch (error: unknown) {
      // 编辑过程中的畸形 XML 不应该让扩展崩溃：退化为空大纲。
      console.error('[svg-outline] failed to build outline', error);
      return [];
    }
  }
}

function toDocumentSymbols(symbols: readonly OutlineSymbol[]): vscode.DocumentSymbol[] {
  const result: vscode.DocumentSymbol[] = [];
  const pending: Array<{ readonly symbol: OutlineSymbol; readonly parent: vscode.DocumentSymbol | null }> =
    [];
  for (let index = symbols.length - 1; index >= 0; index -= 1) {
    const symbol = symbols[index];
    if (symbol !== undefined) pending.push({ symbol, parent: null });
  }

  while (pending.length > 0) {
    const entry = pending.pop();
    if (entry === undefined) break;
    const node = toDocumentSymbol(entry.symbol);
    if (entry.parent === null) result.push(node);
    else entry.parent.children.push(node);

    for (let index = entry.symbol.children.length - 1; index >= 0; index -= 1) {
      const child = entry.symbol.children[index];
      if (child !== undefined) pending.push({ symbol: child, parent: node });
    }
  }
  return result;
}

function toDocumentSymbol(symbol: OutlineSymbol): vscode.DocumentSymbol {
  const range = toRange(symbol.range);
  const selectionRange = toRange(symbol.selectionRange);
  return new vscode.DocumentSymbol(
    symbol.name,
    symbol.detail,
    vscode.SymbolKind.Object,
    range,
    selectionRange,
  );
}

function toRange(range: { readonly start: { line: number; character: number }; readonly end: { line: number; character: number } }): vscode.Range {
  return new vscode.Range(
    range.start.line,
    range.start.character,
    range.end.line,
    range.end.character,
  );
}
