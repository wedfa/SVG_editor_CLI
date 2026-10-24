import { Shape, type AttributeValue } from './Shape.ts';
import type { ShapeContainer } from './ShapeContainer.ts';
import type { ShapeVisitor } from './ShapeVisitor.ts';
import { SvgEditorError } from '../shared/errors.ts';

/**
 * Composite 模式中的 Composite。
 *
 * Group 与叶子共享 Shape 接口，因此 move / scale / setAttribute 可以
 * 递归作用于整棵子树；同时 Group 自己也能作为子节点继续嵌套。
 */
export class Group extends Shape implements ShapeContainer {
  override readonly type = 'g' as const;

  private readonly childShapes: Shape[] = [];

  constructor(id: string) {
    super(id);
  }

  get children(): readonly Shape[] {
    return this.childShapes;
  }

  indexOf(shape: Shape): number {
    return this.childShapes.indexOf(shape);
  }

  contains(shape: Shape): boolean {
    if (shape === this) {
      return true;
    }
    for (const child of this.childShapes) {
      if (child === shape) {
        return true;
      }
      if (child instanceof Group && child.contains(shape)) {
        return true;
      }
    }
    return false;
  }

  /**
   * 将图形挂到本容器。若图形已在其他容器中，会先从原位置摘除。
   * 拒绝把容器挂进自己的子树，保证结构始终是一棵树。
   */
  append(shape: Shape, index: number = this.childShapes.length): void {
    if (shape === this || (shape instanceof Group && shape.contains(this))) {
      throw new SvgEditorError(
        'cyclic-container',
        `cannot move container into its own descendant: ${shape.id}`,
      );
    }

    if (shape.parent === this) {
      const currentIndex = this.childShapes.indexOf(shape);
      if (currentIndex >= 0) {
        this.childShapes.splice(currentIndex, 1);
      }
    } else {
      shape.parent?.remove(shape);
    }

    shape.attachParent(this);
    const target = Math.max(0, Math.min(index, this.childShapes.length));
    this.childShapes.splice(target, 0, shape);
  }

  remove(shape: Shape): void {
    const index = this.childShapes.indexOf(shape);
    if (index < 0) {
      return;
    }
    this.childShapes.splice(index, 1);
    shape.attachParent(null);
  }

  override move(dx: number, dy: number): void {
    for (const child of this.childShapes) {
      child.move(dx, dy);
    }
  }

  override scale(factor: number): void {
    this.assertScaleFactor(factor);
    for (const child of this.childShapes) {
      child.scale(factor);
    }
  }

  override get geometry(): Readonly<Record<string, AttributeValue>> {
    return {};
  }

  override setGeometryAttribute(name: string, _value: AttributeValue): void {
    this.unknownAttribute(name);
  }

  override accept<T>(visitor: ShapeVisitor<T>): T {
    return visitor.visitGroup(this);
  }
}
