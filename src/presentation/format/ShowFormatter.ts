import type { Group } from '../../domain/Group.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { ShapeVisitor } from '../../domain/ShapeVisitor.ts';
import type { Circle } from '../../domain/shapes/Circle.ts';
import type { Ellipse } from '../../domain/shapes/Ellipse.ts';
import type { Line } from '../../domain/shapes/Line.ts';
import type { Rect } from '../../domain/shapes/Rect.ts';
import type { Text } from '../../domain/shapes/Text.ts';
import { formatNumber } from '../../shared/format.ts';
import { styleText } from './TreeFormatter.ts';

/** `show` 的属性明细渲染器。 */
export class ShowFormatter {
  format(shape: Shape, root: Group): string {
    const parent =
      shape.parent === null
        ? '-'
        : shape.parent === root
          ? 'svg'
          : `g#${shape.parent.id}`;
    const lines = [`${shape.type}#${shape.id}  parent=${parent}`];
    lines.push(shape.accept(new ShowDetailsVisitor()));

    const styles = styleText(shape);
    if (styles.length > 0) {
      lines.push(`  ${styles}`);
    }
    return lines.join('\n');
  }
}

class ShowDetailsVisitor implements ShapeVisitor<string> {
  visitRect(shape: Rect): string {
    return `  x=${n(shape.x)} y=${n(shape.y)} width=${n(shape.width)} height=${n(shape.height)}`;
  }

  visitCircle(shape: Circle): string {
    return `  cx=${n(shape.cx)} cy=${n(shape.cy)} r=${n(shape.r)}`;
  }

  visitEllipse(shape: Ellipse): string {
    return `  cx=${n(shape.cx)} cy=${n(shape.cy)} rx=${n(shape.rx)} ry=${n(shape.ry)}`;
  }

  visitLine(shape: Line): string {
    return `  x1=${n(shape.x1)} y1=${n(shape.y1)} x2=${n(shape.x2)} y2=${n(shape.y2)}`;
  }

  visitText(shape: Text): string {
    return `  x=${n(shape.x)} y=${n(shape.y)}\n  text="${shape.content}"`;
  }

  visitGroup(shape: Group): string {
    return `  children=${shape.children.length}`;
  }
}

function n(value: number): string {
  return formatNumber(value);
}
