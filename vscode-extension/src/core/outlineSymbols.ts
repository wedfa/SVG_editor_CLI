import type { OutlineNode } from './svgOutline';

export interface PositionLike {
  readonly line: number;
  readonly character: number;
}

export interface RangeLike {
  readonly start: PositionLike;
  readonly end: PositionLike;
}

/** 与 vscode.TextDocument 的最小子集，便于脱离 VSCode 测试。 */
export interface DocumentLike {
  positionAt(offset: number): PositionLike;
}

export interface OutlineSymbol {
  readonly name: string;
  readonly detail: string;
  readonly range: RangeLike;
  readonly selectionRange: RangeLike;
  readonly children: OutlineSymbol[];
}

/**
 * 把纯数据的元素树转换成不依赖 vscode 的大纲节点。
 *
 * 真正的 vscode.DocumentSymbol 由适配器负责创建，因此这里的逻辑
 * （嵌套结构、范围换算、编辑后重新计算）都可以用普通 Node 测试。
 */
export function buildSymbols(
  nodes: readonly OutlineNode[],
  document: DocumentLike,
): OutlineSymbol[] {
  const roots: OutlineSymbol[] = [];
  const pending: Array<{ readonly node: OutlineNode; readonly parent: OutlineSymbol | null }> = [];
  for (let index = nodes.length - 1; index >= 0; index -= 1) {
    const node = nodes[index];
    if (node !== undefined) pending.push({ node, parent: null });
  }

  while (pending.length > 0) {
    const entry = pending.pop();
    if (entry === undefined) break;
    const symbol = createSymbol(entry.node, document);
    if (entry.parent === null) roots.push(symbol);
    else entry.parent.children.push(symbol);

    for (let index = entry.node.children.length - 1; index >= 0; index -= 1) {
      const child = entry.node.children[index];
      if (child !== undefined) pending.push({ node: child, parent: symbol });
    }
  }
  return roots;
}

function createSymbol(node: OutlineNode, document: DocumentLike): OutlineSymbol {
  const nameStart = node.startOffset + 1;
  return {
    name: node.name,
    detail: node.text,
    range: {
      start: document.positionAt(node.startOffset),
      end: document.positionAt(node.endOffset),
    },
    selectionRange: {
      start: document.positionAt(nameStart),
      end: document.positionAt(nameStart + node.tagName.length),
    },
    children: [],
  };
}
