import { Group } from '../domain/Group.ts';
import type { Shape } from '../domain/Shape.ts';

/** 深度优先遍历，root 自身也在结果中。 */
export function collectSubtree(root: Shape): Shape[] {
  const result: Shape[] = [];
  const walk = (shape: Shape): void => {
    result.push(shape);
    if (shape instanceof Group) {
      for (const child of shape.children) {
        walk(child);
      }
    }
  };
  walk(root);
  return result;
}

/** 文档元素数量，不包含根 svg 容器。 */
export function countDocumentShapes(root: Shape): number {
  return Math.max(0, collectSubtree(root).length - 1);
}
