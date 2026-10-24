import { readFileSync } from 'node:fs';
import { XMLParser, XMLValidator } from 'fast-xml-parser';

import { CanvasDocument } from '../../domain/CanvasDocument.ts';
import { Group } from '../../domain/Group.ts';
import type { Shape } from '../../domain/Shape.ts';
import { ShapeFactory } from '../../domain/ShapeFactory.ts';
import type { DocumentReadResult, DocumentReader } from '../../application/ports/DocumentReader.ts';
import { DuplicateIdError, SvgEditorError } from '../../shared/errors.ts';

interface RawNode {
  [key: string]: unknown;
  ':@'?: Record<string, string>;
}

interface ParseContext {
  readonly usedIds: Set<string>;
  readonly counters: Map<string, number>;
  readonly warnings: string[];
}

const SVG_GEOMETRY_ARGUMENTS: Readonly<Record<string, readonly string[]>> = {
  rect: ['x', 'y', 'width', 'height'],
  circle: ['cx', 'cy', 'r'],
  ellipse: ['cx', 'cy', 'rx', 'ry'],
  line: ['x1', 'y1', 'x2', 'y2'],
  text: ['x', 'y'],
  g: [],
};

/**
 * SVG 读入器。
 *
 * 只负责 XML → 领域对象，不关心 CLI。读取分两步：
 * 1. 先收集所有显式 id，避免自动补 id 时与后出现的显式 id 冲突；
 * 2. 再按文档顺序构建图形树，缺 id 时补 `标签名+序号` 并记录警告。
 */
export class SvgReader implements DocumentReader {
  private readonly factory = new ShapeFactory();
  private readonly parser = new XMLParser({
    preserveOrder: true,
    ignoreAttributes: false,
    trimValues: false,
    parseTagValue: false,
    parseAttributeValue: false,
    processEntities: true,
  });

  read(path: string): DocumentReadResult {
    let xml: string;
    try {
      xml = readFileSync(path, 'utf8');
    } catch {
      throw new SvgEditorError('file-read', `cannot read file: ${path}`);
    }
    return this.parse(xml, path);
  }

  parse(xml: string, sourcePath: string | null = null): DocumentReadResult {
    const validation = XMLValidator.validate(xml);
    if (validation !== true) {
      const reason = validation.err?.msg ?? 'invalid XML';
      throw new SvgEditorError('file-read', `cannot read file: ${sourcePath ?? '<string>'} (${reason})`);
    }

    let parsed: unknown;
    try {
      parsed = this.parser.parse(xml);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new SvgEditorError('file-read', `cannot read file: ${sourcePath ?? '<string>'} (${reason})`);
    }

    const roots = Array.isArray(parsed) ? (parsed as RawNode[]) : [];
    const svgNode = roots.find((node) => localName(tagName(node)) === 'svg');
    if (svgNode === undefined) {
      throw new SvgEditorError('invalid-svg', 'invalid SVG: missing <svg> root');
    }

    const svgAttributes = attributesOf(svgNode);
    const viewBox = svgAttributes.viewBox
      ?.trim()
      .split(/[\s,]+/)
      .map((value) => Number(value));
    const viewBoxWidth = viewBox?.[2];
    const viewBoxHeight = viewBox?.[3];
    const width = lengthAttribute(svgAttributes.width, viewBoxWidth ?? 800);
    const height = lengthAttribute(svgAttributes.height, viewBoxHeight ?? 600);

    const explicitIds = new Set<string>();
    this.collectExplicitIds(svgChildren(svgNode), explicitIds);

    const context: ParseContext = {
      usedIds: new Set(explicitIds),
      counters: new Map<string, number>(),
      warnings: [],
    };
    const topLevel = this.buildShapes(svgChildren(svgNode), context);

    const document = new CanvasDocument(width, height);
    for (const shape of topLevel) {
      document.root.append(shape);
      document.register(shape);
    }
    if (sourcePath !== null) {
      document.setSourcePath(sourcePath);
    }

    return { document, warnings: context.warnings };
  }

  private collectExplicitIds(nodes: readonly RawNode[], ids: Set<string>): void {
    for (const node of nodes) {
      const tag = localName(tagName(node));
      if (tag === null || tag.startsWith('#')) {
        continue;
      }
      const attributes = attributesOf(node);
      const id = attributes.id;
      if (id !== undefined) {
        if (ids.has(id)) {
          throw new DuplicateIdError(id);
        }
        ids.add(id);
      }
      this.collectExplicitIds(childrenOf(node), ids);
    }
  }

  private buildShapes(nodes: readonly RawNode[], context: ParseContext): Shape[] {
    const shapes: Shape[] = [];

    for (const node of nodes) {
      const rawTag = tagName(node);
      const tag = localName(rawTag);
      if (tag === null || tag.startsWith('#')) {
        continue;
      }

      const argumentNames = SVG_GEOMETRY_ARGUMENTS[tag];
      if (argumentNames === undefined) {
        context.warnings.push(`warning: unsupported element <${tag}> skipped`);
        continue;
      }

      const attributes = attributesOf(node);
      let id = attributes.id;
      if (id === undefined) {
        id = this.allocateId(tag, context);
        context.warnings.push(`warning: assigned id ${id} to unnamed <${tag}>`);
      }

      const args = argumentNames.map((name) => String(numberAttribute(attributes, name)));
      if (tag === 'text') {
        args.push(textContent(node).trim());
      }

      // 图形类型分派只发生在 ShapeFactory；这里只做 XML 标签到构造参数的映射。
      const shape = this.factory.create(tag, id, args);
      if (shape instanceof Group) {
        for (const child of this.buildShapes(childrenOf(node), context)) {
          shape.append(child);
        }
      }

      const style = this.styleOf(attributes);
      for (const [name, value] of Object.entries(style)) {
        shape.setAttribute(name, value);
      }
      shapes.push(shape);
    }

    return shapes;
  }

  private styleOf(attributes: Readonly<Record<string, string>>): Record<string, string> {
    const style: Record<string, string> = {};
    for (const name of ['fill', 'stroke', 'stroke-width']) {
      const value = attributes[name];
      if (value !== undefined) {
        style[name] = value;
      }
    }
    return style;
  }

  private allocateId(tag: string, context: ParseContext): string {
    let sequence = context.counters.get(tag) ?? 1;
    let candidate = `${tag}${sequence}`;
    while (context.usedIds.has(candidate)) {
      sequence += 1;
      candidate = `${tag}${sequence}`;
    }
    context.counters.set(tag, sequence + 1);
    context.usedIds.add(candidate);
    return candidate;
  }
}

function childrenOf(node: RawNode): RawNode[] {
  const tag = tagName(node);
  if (tag === null) {
    return [];
  }
  const value = node[tag];
  return Array.isArray(value) ? (value as RawNode[]) : [];
}

function svgChildren(node: RawNode): RawNode[] {
  return childrenOf(node);
}

function tagName(node: RawNode): string | null {
  for (const key of Object.keys(node)) {
    if (key !== ':@') {
      return key;
    }
  }
  return null;
}

function localName(name: string | null): string | null {
  if (name === null) {
    return null;
  }
  const separator = name.indexOf(':');
  return separator >= 0 ? name.slice(separator + 1) : name;
}

function attributesOf(node: RawNode): Record<string, string> {
  const raw = node[':@'];
  if (raw === undefined) {
    return {};
  }
  const attributes: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    attributes[key.startsWith('@_') ? key.slice(2) : key] = String(value);
  }
  return attributes;
}

function textContent(node: RawNode): string {
  let text = '';
  for (const child of childrenOf(node)) {
    const tag = tagName(child);
    if (tag === '#text') {
      text += String(child['#text'] ?? '');
    } else if (tag !== null && !tag.startsWith('#')) {
      text += textContent(child);
    }
  }
  return text;
}

function numberAttribute(attributes: Readonly<Record<string, string>>, name: string): number {
  const value = Number(attributes[name] ?? '0');
  return Number.isFinite(value) ? value : 0;
}

function lengthAttribute(raw: string | undefined, fallback: number): number {
  if (raw === undefined) {
    return Number.isFinite(fallback) && fallback > 0 ? fallback : 800;
  }
  const match = /^\s*([0-9]*\.?[0-9]+)(?:px)?\s*$/.exec(raw);
  if (match === null) {
    return Number.isFinite(fallback) && fallback > 0 ? fallback : 800;
  }
  const value = Number(match[1]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}
