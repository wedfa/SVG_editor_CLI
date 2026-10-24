import type { CommandResult, EditCommand } from '../Command.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { ShapeContainer } from '../../domain/ShapeContainer.ts';
import { HistoryError } from '../../shared/errors.ts';

export type ReorderDirection = 'front' | 'back';

/** 调整 z-order：先摘除再按目标位置插回；undo 恢复原下标。 */
export class ReorderShapeCommand implements EditCommand {
  readonly kind = 'edit' as const;
  readonly name = 'reorder';

  private readonly shape: Shape;
  private readonly direction: ReorderDirection;
  private parent: ShapeContainer | null = null;
  private oldIndex = -1;

  constructor(shape: Shape, direction: ReorderDirection) {
    this.shape = shape;
    this.direction = direction;
  }

  execute(): CommandResult {
    const parent = this.shape.parent;
    if (parent === null) {
      throw new HistoryError(`cannot reorder root shape: ${this.shape.id}`);
    }

    this.parent = parent;
    this.oldIndex = parent.indexOf(this.shape);
    parent.remove(this.shape);
    parent.append(this.shape, this.direction === 'back' ? 0 : undefined);

    return { message: `${this.shape.type}#${this.shape.id} moved to ${this.direction}` };
  }

  undo(): CommandResult {
    const parent = this.parent;
    if (parent === null) {
      throw new HistoryError(`cannot undo reorder: no saved parent for ${this.shape.id}`);
    }
    parent.remove(this.shape);
    parent.append(this.shape, this.oldIndex);
    return { message: `${this.shape.type}#${this.shape.id} z-order restored` };
  }
}
