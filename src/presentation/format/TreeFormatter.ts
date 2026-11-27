import type { CanvasDocument } from '../../domain/CanvasDocument.ts';
import { Group } from '../../domain/Group.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { ShapeVisitor } from '../../domain/ShapeVisitor.ts';
import type { Circle } from '../../domain/shapes/Circle.ts';
import type { Ellipse } from '../../domain/shapes/Ellipse.ts';
import type { Line } from '../../domain/shapes/Line.ts';
import type { Rect } from '../../domain/shapes/Rect.ts';
import type { Text } from '../../domain/shapes/Text.ts';
import { formatNumber } from '../../shared/format.ts';
import type { TreeDecorator } from '../../kernel/extensions/TreeDecorator.ts';

/**
 * `tree` 的结构树渲染器。属性内联，方便脱离画布判断几何。
 *
 * 行尾标签由 TreeDecorator 扩展点提供；渲染器只负责按注册顺序拼接，
 * 不认识任何具体标签。decorators 为空时输出与 Phase 1 逐字节一致。
 */
export class TreeFormatter {
  formatDocument(document: CanvasDocument, decorators: readonly TreeDecorator[] = []): string {
    const tags = this.tagsFor(document, document.root, true, decorators);
    const lines = [
      `svg (${formatNumber(document.width)}x${formatNumber(document.height)})${tags}`,
    ];
    this.appendChildren(document.root.children, '', lines, document, decorators);
    return lines.join('\n');
  }

  formatSubtree(
    shape: Shape,
    document: CanvasDocument,
    decorators: readonly TreeDecorator[] = [],
  ): string {
    const tags = this.tagsFor(document, shape, false, decorators);
    const lines = [`${this.label(shape)}${tags}`];
    if (shape instanceof Group) {
      this.appendChildren(shape.children, '', lines, document, decorators);
    }
    return lines.join('\n');
  }

  private appendChildren(
    children: readonly Shape[],
    prefix: string,
    lines: string[],
    document: CanvasDocument,
    decorators: readonly TreeDecorator[],
  ): void {
    const labels = children.map((child) => this.label(child));
    const width = Math.max(0, ...labels.map((label) => label.length));

    children.forEach((child, index) => {
      const isLast = index === children.length - 1;
      const connector = isLast ? '└── ' : '├── ';
      const details = child.accept(new TreeDetailsVisitor());
      const label = labels[index] ?? this.label(child);
      const padded = label.padEnd(width);
      const tags = this.tagsFor(document, child, false, decorators);
      lines.push(
        `${prefix}${connector}${padded}${details.length > 0 ? `  ${details}` : ''}${tags}`.trimEnd(),
      );

      if (child instanceof Group) {
        const nextPrefix = `${prefix}${isLast ? '    ' : '│   '}`;
        this.appendChildren(child.children, nextPrefix, lines, document, decorators);
      }
    });
  }

  private label(shape: Shape): string {
    return `${shape.type}#${shape.id}`;
  }

  private tagsFor(
    document: CanvasDocument,
    shape: Shape,
    isRoot: boolean,
    decorators: readonly TreeDecorator[],
  ): string {
    const tags: string[] = [];
    for (const decorator of decorators) {
      for (const tag of decorator.decorate({ document, shape, isRoot })) {
        if (tag.length > 0) tags.push(tag);
      }
    }
    return tags.length > 0 ? ` ${tags.join(' ')}` : '';
  }
}

class TreeDetailsVisitor implements ShapeVisitor<string> {
  visitRect(shape: Rect): string {
    return withStyles(
      shape,
      `x=${n(shape.x)} y=${n(shape.y)} w=${n(shape.width)} h=${n(shape.height)}`,
    );
  }

  visitCircle(shape: Circle): string {
    return withStyles(shape, `cx=${n(shape.cx)} cy=${n(shape.cy)} r=${n(shape.r)}`);
  }

  visitEllipse(shape: Ellipse): string {
    return withStyles(
      shape,
      `cx=${n(shape.cx)} cy=${n(shape.cy)} rx=${n(shape.rx)} ry=${n(shape.ry)}`,
    );
  }

  visitLine(shape: Line): string {
    return withStyles(
      shape,
      `(${n(shape.x1)},${n(shape.y1)}) -> (${n(shape.x2)},${n(shape.y2)})`,
    );
  }

  visitText(shape: Text): string {
    return withStyles(shape, `(${n(shape.x)},${n(shape.y)}) "${shape.content}"`);
  }

  visitGroup(shape: Group): string {
    return styleText(shape);
  }
}

function withStyles(shape: Shape, geometry: string): string {
  const styles = styleText(shape);
  return styles.length > 0 ? `${geometry} ${styles}` : geometry;
}

export function styleText(shape: Shape): string {
  const parts: string[] = [];
  for (const name of ['fill', 'stroke', 'stroke-width'] as const) {
    const value = shape.getStyle(name);
    if (value !== undefined) {
      parts.push(`${name}=${value}`);
    }
  }
  return parts.join(' ');
}

function n(value: number): string {
  return formatNumber(value);
}
