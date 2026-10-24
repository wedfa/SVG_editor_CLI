import { Group } from './Group.ts';
import type { Shape } from './Shape.ts';
import { Circle } from './shapes/Circle.ts';
import { Ellipse } from './shapes/Ellipse.ts';
import { Line } from './shapes/Line.ts';
import { Rect } from './shapes/Rect.ts';
import { Text } from './shapes/Text.ts';
import { SvgEditorError } from '../shared/errors.ts';

/**
 * 图形工厂：整个工程中唯一的“类型名 → 类”分派点。
 *
 * CLI 传入字符串参数，SVG 读入器传入 XML 属性映射出的字符串参数，
 * 两条输入路径最终都汇聚到这里；插件化阶段替换为 ShapeProvider 注册表。
 */
export class ShapeFactory {
  create(type: string, id: string, args: readonly string[]): Shape {
    switch (type) {
      case 'rect':
        return this.createRect(id, args);
      case 'circle':
        return this.createCircle(id, args);
      case 'ellipse':
        return this.createEllipse(id, args);
      case 'line':
        return this.createLine(id, args);
      case 'text':
        return this.createText(id, args);
      case 'g':
        return this.createGroup(id, args);
      default:
        throw new SvgEditorError(
          'unknown-shape-type',
          `unknown shape type: ${type} (is the plugin loaded?)`,
        );
    }
  }

  private createRect(id: string, args: readonly string[]): Rect {
    this.expectArgumentCount('rect <id> <x> <y> <w> <h> [fill]', args, 4, 5);
    const rect = new Rect(
      id,
      this.number(args, 0, 'x'),
      this.number(args, 1, 'y'),
      this.number(args, 2, 'width'),
      this.number(args, 3, 'height'),
    );
    if (args[4] !== undefined) {
      rect.setAttribute('fill', args[4]);
    }
    return rect;
  }

  private createCircle(id: string, args: readonly string[]): Circle {
    this.expectArgumentCount('circle <id> <cx> <cy> <r> [fill]', args, 3, 4);
    const circle = new Circle(
      id,
      this.number(args, 0, 'cx'),
      this.number(args, 1, 'cy'),
      this.number(args, 2, 'r'),
    );
    if (args[3] !== undefined) {
      circle.setAttribute('fill', args[3]);
    }
    return circle;
  }

  private createEllipse(id: string, args: readonly string[]): Ellipse {
    this.expectArgumentCount('ellipse <id> <cx> <cy> <rx> <ry> [fill]', args, 4, 5);
    const ellipse = new Ellipse(
      id,
      this.number(args, 0, 'cx'),
      this.number(args, 1, 'cy'),
      this.number(args, 2, 'rx'),
      this.number(args, 3, 'ry'),
    );
    if (args[4] !== undefined) {
      ellipse.setAttribute('fill', args[4]);
    }
    return ellipse;
  }

  private createLine(id: string, args: readonly string[]): Line {
    this.expectArgumentCount('line <id> <x1> <y1> <x2> <y2> [stroke]', args, 4, 5);
    const line = new Line(
      id,
      this.number(args, 0, 'x1'),
      this.number(args, 1, 'y1'),
      this.number(args, 2, 'x2'),
      this.number(args, 3, 'y2'),
    );
    if (args[4] !== undefined) {
      line.setAttribute('stroke', args[4]);
    }
    return line;
  }

  private createText(id: string, args: readonly string[]): Text {
    this.expectArgumentCount('text <id> <x> <y> "content"', args, 3, 3);
    return new Text(id, this.number(args, 0, 'x'), this.number(args, 1, 'y'), args[2] ?? '');
  }

  private createGroup(id: string, args: readonly string[]): Group {
    this.expectArgumentCount('g <id>', args, 0, 0);
    return new Group(id);
  }

  private expectArgumentCount(
    usage: string,
    args: readonly string[],
    min: number,
    max: number,
  ): void {
    if (args.length < min || args.length > max) {
      throw new SvgEditorError('usage', `usage: create ${usage}`);
    }
  }

  private number(args: readonly string[], index: number, name: string): number {
    const raw = args[index];
    if (raw === undefined) {
      throw new SvgEditorError('usage', `missing ${name}`);
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      throw new SvgEditorError('invalid-number', `invalid ${name}: ${raw}`);
    }
    return value;
  }
}
