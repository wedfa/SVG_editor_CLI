import type { Shape } from './Shape.ts';
import { Group } from './Group.ts';
import { DuplicateIdError } from '../shared/errors.ts';

/**
 * 文档级别的 id 索引。
 *
 * id 是命令定位图形的唯一入口，所以唯一性必须在“整棵树”范围检查，
 * 不能只检查某一层的 children。索引只做查找，不持有业务规则。
 */
export class ShapeIndex {
  private readonly byId = new Map<string, Shape>();

  get size(): number {
    return this.byId.size;
  }

  add(shape: Shape): void {
    const added: Shape[] = [];

    const walk = (node: Shape): void => {
      if (this.byId.has(node.id)) {
        throw new DuplicateIdError(node.id);
      }
      this.byId.set(node.id, node);
      added.push(node);
      if (node instanceof Group) {
        for (const child of node.children) {
          walk(child);
        }
      }
    };

    try {
      walk(shape);
    } catch (error) {
      for (const node of added) {
        this.byId.delete(node.id);
      }
      throw error;
    }
  }

  remove(shape: Shape): void {
    if (this.byId.get(shape.id) !== shape) {
      return;
    }
    this.byId.delete(shape.id);
    if (shape instanceof Group) {
      for (const child of shape.children) {
        this.remove(child);
      }
    }
  }

  get(id: string): Shape | undefined {
    return this.byId.get(id);
  }

  has(id: string): boolean {
    return this.byId.has(id);
  }

  clear(): void {
    this.byId.clear();
  }
}
