import type { EditCommand, CommandResult } from '../Command.ts';
import type { CanvasDocument } from '../../domain/CanvasDocument.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { ShapeContainer } from '../../domain/ShapeContainer.ts';
import { DuplicateIdError, HistoryError } from '../../shared/errors.ts';

/**
 * 新建图形的命令。图形对象由调用方（后续是 ShapeFactory）创建，
 * 命令只负责“挂载 + 注册 id”以及反向恢复，职责边界清晰。
 */
export class CreateShapeCommand implements EditCommand {
  readonly kind = 'edit' as const;
  readonly name = 'create';

  private readonly document: CanvasDocument;
  private readonly shape: Shape;
  private readonly parent: ShapeContainer;

  constructor(document: CanvasDocument, shape: Shape, parent: ShapeContainer) {
    this.document = document;
    this.shape = shape;
    this.parent = parent;
  }

  execute(): CommandResult {
    if (this.document.hasShape(this.shape.id)) {
      throw new DuplicateIdError(this.shape.id);
    }

    this.parent.append(this.shape);
    try {
      this.document.register(this.shape);
    } catch (error) {
      this.parent.remove(this.shape);
      throw error;
    }

    return { message: `${this.shape.type}#${this.shape.id} created` };
  }

  undo(): CommandResult {
    if (this.shape.parent !== this.parent) {
      throw new HistoryError(`cannot undo create: ${this.shape.id} has moved`);
    }
    this.parent.remove(this.shape);
    this.document.unregister(this.shape);
    return { message: `${this.shape.type}#${this.shape.id} creation undone` };
  }
}
