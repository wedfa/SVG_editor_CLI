import type { EditCommand, CommandResult } from '../Command.ts';
import type { CanvasDocument } from '../../domain/CanvasDocument.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { ShapeContainer } from '../../domain/ShapeContainer.ts';
import { HistoryError } from '../../shared/errors.ts';

/**
 * 删除命令保存父容器和原下标，undo 才能恢复到原来的 z-order。
 * 删除 Group 时索引会同步移除整棵子树，但命令只持有顶层 Shape 引用，
 * 子树对象本身仍完整存在，因此恢复是结构恢复而不是复制。
 */
export class DeleteShapeCommand implements EditCommand {
  readonly kind = 'edit' as const;
  readonly name = 'delete';

  private readonly document: CanvasDocument;
  private readonly shape: Shape;

  private parent: ShapeContainer | null = null;
  private index = -1;

  constructor(document: CanvasDocument, shape: Shape) {
    this.document = document;
    this.shape = shape;
  }

  execute(): CommandResult {
    const parent = this.shape.parent;
    if (parent === null) {
      throw new HistoryError(`cannot delete root shape: ${this.shape.id}`);
    }

    const index = parent.indexOf(this.shape);
    if (index < 0) {
      throw new HistoryError(`cannot delete detached shape: ${this.shape.id}`);
    }

    this.parent = parent;
    this.index = index;
    parent.remove(this.shape);
    this.document.unregister(this.shape);

    return { message: `${this.shape.type}#${this.shape.id} deleted` };
  }

  undo(): CommandResult {
    const parent = this.parent;
    if (parent === null) {
      throw new HistoryError(`cannot undo delete: no saved parent for ${this.shape.id}`);
    }

    parent.append(this.shape, this.index);
    try {
      this.document.register(this.shape);
    } catch (error) {
      parent.remove(this.shape);
      throw error;
    }

    return { message: `${this.shape.type}#${this.shape.id} restored into ${parent.id}` };
  }
}
