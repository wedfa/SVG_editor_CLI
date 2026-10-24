import type { Circle } from './shapes/Circle.ts';
import type { Ellipse } from './shapes/Ellipse.ts';
import type { Line } from './shapes/Line.ts';
import type { Rect } from './shapes/Rect.ts';
import type { Text } from './shapes/Text.ts';
import type { Group } from './Group.ts';

/**
 * 显示与序列化共用同一套树遍历入口。
 * 具体输出格式不属于领域模型，而由访问者决定。
 */
export interface ShapeVisitor<T> {
  visitRect(shape: Rect): T;
  visitCircle(shape: Circle): T;
  visitEllipse(shape: Ellipse): T;
  visitLine(shape: Line): T;
  visitText(shape: Text): T;
  visitGroup(shape: Group): T;
}
