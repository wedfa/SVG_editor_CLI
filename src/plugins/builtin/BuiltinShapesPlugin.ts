import { Circle } from '../../domain/shapes/Circle.ts';
import { Ellipse } from '../../domain/shapes/Ellipse.ts';
import { Line } from '../../domain/shapes/Line.ts';
import { Rect } from '../../domain/shapes/Rect.ts';
import { Text } from '../../domain/shapes/Text.ts';
import { Group } from '../../domain/Group.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { PluginContext } from '../../kernel/PluginContext.ts';
import type { ShapeElement, ShapeProvider } from '../../kernel/extensions/ShapeProvider.ts';
import { attributeNumber, expectArgumentCount, numberArgument } from '../support/createArguments.ts';

/**
 * 内置图形插件：把 Phase 1 的六种图形改成插件式注册。
 *
 * 行为与原 ShapeFactory 完全一致（参数个数、可选 fill/stroke、
 * 错误消息），因此默认装配下 Phase 1 的回归输出不变。
 */
export class BuiltinShapesPlugin {
  readonly name = 'builtin-shapes';

  activate(context: PluginContext): void {
    context.shapes.register(new RectShapeProvider());
    context.shapes.register(new CircleShapeProvider());
    context.shapes.register(new EllipseShapeProvider());
    context.shapes.register(new LineShapeProvider());
    context.shapes.register(new TextShapeProvider());
    context.shapes.register(new GroupShapeProvider());
  }
}

export default new BuiltinShapesPlugin();

class RectShapeProvider implements ShapeProvider {
  readonly type = 'rect';
  readonly xmlTag = 'rect';

  create(id: string, args: readonly string[]): Shape {
    expectArgumentCount('rect <id> <x> <y> <w> <h> [fill]', args, 4, 5);
    const shape = new Rect(
      id,
      numberArgument(args, 0, 'x'),
      numberArgument(args, 1, 'y'),
      numberArgument(args, 2, 'width'),
      numberArgument(args, 3, 'height'),
    );
    const fill = args[4];
    if (fill !== undefined) shape.setAttribute('fill', fill);
    return shape;
  }

  restore(element: ShapeElement, id: string): Shape {
    return new Rect(
      id,
      attributeNumber(element.attributes, 'x'),
      attributeNumber(element.attributes, 'y'),
      attributeNumber(element.attributes, 'width'),
      attributeNumber(element.attributes, 'height'),
    );
  }
}

class CircleShapeProvider implements ShapeProvider {
  readonly type = 'circle';
  readonly xmlTag = 'circle';

  create(id: string, args: readonly string[]): Shape {
    expectArgumentCount('circle <id> <cx> <cy> <r> [fill]', args, 3, 4);
    const shape = new Circle(
      id,
      numberArgument(args, 0, 'cx'),
      numberArgument(args, 1, 'cy'),
      numberArgument(args, 2, 'r'),
    );
    const fill = args[3];
    if (fill !== undefined) shape.setAttribute('fill', fill);
    return shape;
  }

  restore(element: ShapeElement, id: string): Shape {
    return new Circle(
      id,
      attributeNumber(element.attributes, 'cx'),
      attributeNumber(element.attributes, 'cy'),
      attributeNumber(element.attributes, 'r'),
    );
  }
}

class EllipseShapeProvider implements ShapeProvider {
  readonly type = 'ellipse';
  readonly xmlTag = 'ellipse';

  create(id: string, args: readonly string[]): Shape {
    expectArgumentCount('ellipse <id> <cx> <cy> <rx> <ry> [fill]', args, 4, 5);
    const shape = new Ellipse(
      id,
      numberArgument(args, 0, 'cx'),
      numberArgument(args, 1, 'cy'),
      numberArgument(args, 2, 'rx'),
      numberArgument(args, 3, 'ry'),
    );
    const fill = args[4];
    if (fill !== undefined) shape.setAttribute('fill', fill);
    return shape;
  }

  restore(element: ShapeElement, id: string): Shape {
    return new Ellipse(
      id,
      attributeNumber(element.attributes, 'cx'),
      attributeNumber(element.attributes, 'cy'),
      attributeNumber(element.attributes, 'rx'),
      attributeNumber(element.attributes, 'ry'),
    );
  }
}

class LineShapeProvider implements ShapeProvider {
  readonly type = 'line';
  readonly xmlTag = 'line';

  create(id: string, args: readonly string[]): Shape {
    expectArgumentCount('line <id> <x1> <y1> <x2> <y2> [stroke]', args, 4, 5);
    const shape = new Line(
      id,
      numberArgument(args, 0, 'x1'),
      numberArgument(args, 1, 'y1'),
      numberArgument(args, 2, 'x2'),
      numberArgument(args, 3, 'y2'),
    );
    const stroke = args[4];
    if (stroke !== undefined) shape.setAttribute('stroke', stroke);
    return shape;
  }

  restore(element: ShapeElement, id: string): Shape {
    return new Line(
      id,
      attributeNumber(element.attributes, 'x1'),
      attributeNumber(element.attributes, 'y1'),
      attributeNumber(element.attributes, 'x2'),
      attributeNumber(element.attributes, 'y2'),
    );
  }
}

class TextShapeProvider implements ShapeProvider {
  readonly type = 'text';
  readonly xmlTag = 'text';

  create(id: string, args: readonly string[]): Shape {
    expectArgumentCount('text <id> <x> <y> "content"', args, 3, 3);
    return new Text(
      id,
      numberArgument(args, 0, 'x'),
      numberArgument(args, 1, 'y'),
      args[2] ?? '',
    );
  }

  restore(element: ShapeElement, id: string): Shape {
    return new Text(
      id,
      attributeNumber(element.attributes, 'x'),
      attributeNumber(element.attributes, 'y'),
      element.text,
    );
  }
}

class GroupShapeProvider implements ShapeProvider {
  readonly type = 'g';
  readonly xmlTag = 'g';
  readonly container = true;

  create(id: string, args: readonly string[]): Shape {
    expectArgumentCount('g <id>', args, 0, 0);
    return new Group(id);
  }

  restore(_element: ShapeElement, id: string, children: readonly Shape[]): Shape {
    const group = new Group(id);
    for (const child of children) group.append(child);
    return group;
  }
}
