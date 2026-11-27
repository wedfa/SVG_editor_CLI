import { writeFileSync } from 'node:fs';

import type { CanvasDocument } from '../../domain/CanvasDocument.ts';
import { Group } from '../../domain/Group.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { ShapeVisitor } from '../../domain/ShapeVisitor.ts';
import type { Circle } from '../../domain/shapes/Circle.ts';
import type { Ellipse } from '../../domain/shapes/Ellipse.ts';
import type { Line } from '../../domain/shapes/Line.ts';
import type { Rect } from '../../domain/shapes/Rect.ts';
import type { Text } from '../../domain/shapes/Text.ts';
import type { DocumentWriter } from '../../application/ports/DocumentWriter.ts';
import { SvgEditorError } from '../../shared/errors.ts';
import { formatNumber } from '../../shared/format.ts';

/**
 * SVG 写出器。图形序列化走 ShapeVisitor，
 * 领域对象本身不包含任何 XML 字符串拼装逻辑。
 */
export class SvgWriter implements DocumentWriter {
  write(document: CanvasDocument, path: string): void {
    const xml = this.serialize(document);
    try {
      writeFileSync(path, `${xml}\n`, 'utf8');
    } catch {
      throw new SvgEditorError('file-write', `cannot write file: ${path}`);
    }
  }

  serialize(document: CanvasDocument): string {
    const header = '<?xml version="1.0" encoding="UTF-8"?>';
    const root =
      `<svg xmlns="http://www.w3.org/2000/svg" ` +
      `width="${formatNumber(document.width)}" height="${formatNumber(document.height)}" ` +
      `viewBox="0 0 ${formatNumber(document.width)} ${formatNumber(document.height)}">`;

    const lines = [header, root];
    for (const child of document.root.children) {
      lines.push(child.accept(new SvgShapeSerializer(1)));
    }
    lines.push('</svg>');
    return lines.join('\n');
  }
}

class SvgShapeSerializer implements ShapeVisitor<string> {
  private readonly depth: number;

  constructor(depth: number) {
    this.depth = depth;
  }

  visitRect(shape: Rect): string {
    return `${this.indent()}<rect ${this.attributes(shape)}/>`;
  }

  visitCircle(shape: Circle): string {
    return `${this.indent()}<circle ${this.attributes(shape)}/>`;
  }

  visitEllipse(shape: Ellipse): string {
    return `${this.indent()}<ellipse ${this.attributes(shape)}/>`;
  }

  visitLine(shape: Line): string {
    return `${this.indent()}<line ${this.attributes(shape)}/>`;
  }

  visitText(shape: Text): string {
    return `${this.indent()}<text ${this.attributes(shape)}>${escapeText(shape.content)}</text>`;
  }

  visitGroup(shape: Group): string {
    const attributes = this.attributes(shape);
    if (shape.children.length === 0) {
      return `${this.indent()}<g ${attributes}/>`;
    }

    const lines = [`${this.indent()}<g ${attributes}>`];
    for (const child of shape.children) {
      lines.push(child.accept(new SvgShapeSerializer(this.depth + 1)));
    }
    lines.push(`${this.indent()}</g>`);
    return lines.join('\n');
  }

  private attributes(shape: Shape): string {
    const parts: string[] = [];
    for (const [name, value] of Object.entries(shape.attributes)) {
      if (name === 'text') {
        continue;
      }
      const text = typeof value === 'number' ? formatNumber(value) : String(value);
      parts.push(`${name}="${escapeAttribute(text)}"`);
    }
    for (const [name, value] of Object.entries(shape.pluginAttributes)) {
      parts.push(`${name}="${escapeAttribute(value)}"`);
    }
    return parts.join(' ');
  }

  private indent(): string {
    return '  '.repeat(this.depth);
  }
}

function escapeAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeText(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
