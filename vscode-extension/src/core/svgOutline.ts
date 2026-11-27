/**
 * SVG 大纲的极简 XML 扫描器。
 *
 * 只服务于编辑器大纲：不做 XML/SVG 规范校验，不建 DOM，不解析命名空间。
 * 目标是拿到「每个元素的标签名、id、起止偏移、父子关系」，因此手写扫描
 * 比引入 XML 库更可控：输入被编辑到一半（标签未闭合、属性未写完、括号
 * 不配对）时，仍能返回部分结构而不是抛异常。
 */

export interface OutlineNode {
  readonly tagName: string;
  readonly id: string | null;
  /** 展示名：有 id 时为 `标签名#id`，否则只有标签名。 */
  readonly name: string;
  /** 开始标签 `<` 的偏移。 */
  readonly startOffset: number;
  /** 开始标签 `>` 之后的偏移；标签被截断时取文本末尾。 */
  readonly tagEndOffset: number;
  /** 结束标签 `>` 之后的偏移；未闭合元素取文本末尾。 */
  readonly endOffset: number;
  readonly selfClosing: boolean;
  /** 元素的直接文本内容（已折叠空白并解码基础实体），用作大纲 detail。 */
  readonly text: string;
  readonly children: OutlineNode[];
}

interface BuildNode {
  readonly tagName: string;
  readonly id: string | null;
  readonly startOffset: number;
  readonly tagEndOffset: number;
  endOffset: number;
  readonly selfClosing: boolean;
  readonly textChunks: string[];
  readonly children: BuildNode[];
}

interface TagEnd {
  /** `>` 之后的偏移；未找到时为文本长度。 */
  readonly offset: number;
  /** 是否真的遇到了 `>`。 */
  readonly closed: boolean;
}

/** 单次解析的节点上限：异常输入（例如超长单行）不至于拖垮扩展宿主。 */
const MAX_OUTLINE_NODES = 5000;

const NAME_CHARACTER = /[A-Za-z0-9_:.-]/;
const WHITESPACE = /\s/;

/**
 * 把 SVG 文本解析成元素树。
 *
 * - 顶层可以有多个元素（例如编辑中途多出来的片段），都会作为根返回；
 * - 注释、CDATA、处理指令、DOCTYPE 等标记不产生节点；
 * - 不配对的结束标签被忽略；未闭合元素在文本末尾收口。
 */
export function parseSvgOutline(text: string): OutlineNode[] {
  const length = text.length;
  const roots: BuildNode[] = [];
  const stack: BuildNode[] = [];
  let nodeCount = 0;
  let cursor = 0;

  const appendText = (from: number, to: number): void => {
    if (to <= from) return;
    const parent = stack[stack.length - 1];
    if (parent !== undefined) parent.textChunks.push(text.slice(from, to));
  };

  const closeElement = (tagName: string, endOffset: number): void => {
    for (let index = stack.length - 1; index >= 0; index -= 1) {
      const candidate = stack[index];
      if (candidate !== undefined && candidate.tagName === tagName) {
        for (let inner = stack.length - 1; inner >= index; inner -= 1) {
          const open = stack[inner];
          if (open !== undefined) open.endOffset = endOffset;
        }
        stack.length = index;
        return;
      }
    }
    // 悬空的结束标签：与任何开始标签都不配对，直接忽略。
  };

  while (cursor < length && nodeCount < MAX_OUTLINE_NODES) {
    const open = text.indexOf('<', cursor);
    if (open < 0) {
      appendText(cursor, length);
      break;
    }
    appendText(cursor, open);

    if (text.startsWith('<!--', open)) {
      const end = text.indexOf('-->', open + 4);
      cursor = end < 0 ? length : end + 3;
      continue;
    }
    if (text.startsWith('<![CDATA[', open)) {
      const end = text.indexOf(']]>', open + 9);
      cursor = end < 0 ? length : end + 3;
      continue;
    }
    if (text.startsWith('<?', open)) {
      const end = text.indexOf('?>', open + 2);
      cursor = end < 0 ? length : end + 2;
      continue;
    }
    if (text.startsWith('<!', open)) {
      cursor = skipMarkupDeclaration(text, open);
      continue;
    }

    if (text[open + 1] === '/') {
      const nameStart = open + 2;
      let nameEnd = nameStart;
      while (nameEnd < length && isNameCharacter(text[nameEnd])) nameEnd += 1;
      const tagName = text.slice(nameStart, nameEnd);
      const closeBracket = text.indexOf('>', nameEnd);
      const endOffset = closeBracket < 0 ? length : closeBracket + 1;
      closeElement(tagName, endOffset);
      cursor = endOffset;
      continue;
    }

    let nameEnd = open + 1;
    while (nameEnd < length && isNameCharacter(text[nameEnd])) nameEnd += 1;
    const tagName = text.slice(open + 1, nameEnd);
    if (tagName.length === 0) {
      // 孤立的 '<'（不是标签），按普通文本跳过，避免死循环。
      cursor = open + 1;
      continue;
    }

    const tagEnd = findTagEnd(text, nameEnd);
    const attributeSource = text.slice(nameEnd, tagEnd.closed ? tagEnd.offset - 1 : length);
    const node: BuildNode = {
      tagName,
      id: parseAttributes(attributeSource).get('id') ?? null,
      startOffset: open,
      tagEndOffset: tagEnd.offset,
      endOffset: tagEnd.offset,
      selfClosing: tagEnd.closed && endsWithSlash(text, nameEnd, tagEnd.offset),
      textChunks: [],
      children: [],
    };

    const parent = stack[stack.length - 1];
    if (parent === undefined) roots.push(node);
    else parent.children.push(node);
    nodeCount += 1;

    if (!node.selfClosing) stack.push(node);
    cursor = tagEnd.offset;
  }

  for (const node of stack) node.endOffset = length;
  return finalize(roots);
}

function isNameCharacter(character: string | undefined): boolean {
  return character !== undefined && NAME_CHARACTER.test(character);
}

/** 找到开始标签的 '>'，跳过引号里的 '>'。 */
function findTagEnd(text: string, from: number): TagEnd {
  let quote: string | null = null;
  for (let index = from; index < text.length; index += 1) {
    const character = text[index];
    if (character === undefined) break;
    if (quote !== null) {
      if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if (character === '>') return { offset: index + 1, closed: true };
  }
  return { offset: text.length, closed: false };
}

/** '>' 前最后一个非空白字符是 '/' 即为自闭合标签。 */
function endsWithSlash(text: string, from: number, endExclusive: number): boolean {
  for (let index = endExclusive - 2; index >= from; index -= 1) {
    const character = text[index];
    if (character === undefined) continue;
    if (WHITESPACE.test(character)) continue;
    return character === '/';
  }
  return false;
}

function parseAttributes(source: string): Map<string, string> {
  const attributes = new Map<string, string>();
  const pattern = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s/>]+))/g;
  for (const match of source.matchAll(pattern)) {
    const name = match[1];
    if (name === undefined) continue;
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    if (!attributes.has(name)) attributes.set(name, value);
  }
  return attributes;
}

/** 跳过 <!DOCTYPE ...>（含内部子集 [...]）。 */
function skipMarkupDeclaration(text: string, from: number): number {
  let bracketDepth = 0;
  for (let index = from + 2; index < text.length; index += 1) {
    const character = text[index];
    if (character === '[') bracketDepth += 1;
    else if (character === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    else if (character === '>' && bracketDepth === 0) return index + 1;
  }
  return text.length;
}

function displayName(tagName: string, id: string | null): string {
  return id !== null && id.length > 0 ? `${tagName}#${id}` : tagName;
}

function decodeEntities(source: string): string {
  return source
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => safeCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, decimal: string) => safeCodePoint(Number.parseInt(decimal, 10)))
    .replace(/&amp;/g, '&');
}

function safeCodePoint(value: number): string {
  if (!Number.isFinite(value) || value < 0 || value > 0x10ffff) return '';
  try {
    return String.fromCodePoint(value);
  } catch {
    return '';
  }
}

/** 迭代转换，避免畸形文档的深嵌套把调用栈打爆。 */
function finalize(roots: readonly BuildNode[]): OutlineNode[] {
  const result: OutlineNode[] = [];
  const pending: Array<{ readonly node: BuildNode; readonly parent: OutlineNode | null }> = [];
  for (let index = roots.length - 1; index >= 0; index -= 1) {
    const root = roots[index];
    if (root !== undefined) pending.push({ node: root, parent: null });
  }

  while (pending.length > 0) {
    const entry = pending.pop();
    if (entry === undefined) break;
    const { node, parent } = entry;
    const outlineNode: OutlineNode = {
      tagName: node.tagName,
      id: node.id,
      name: displayName(node.tagName, node.id),
      startOffset: node.startOffset,
      tagEndOffset: node.tagEndOffset,
      endOffset: Math.max(node.endOffset, node.tagEndOffset),
      selfClosing: node.selfClosing,
      text: decodeEntities(node.textChunks.join('')).replace(/\s+/g, ' ').trim(),
      children: [],
    };
    if (parent === null) result.push(outlineNode);
    else parent.children.push(outlineNode);

    for (let index = node.children.length - 1; index >= 0; index -= 1) {
      const child = node.children[index];
      if (child !== undefined) pending.push({ node: child, parent: outlineNode });
    }
  }
  return result;
}
