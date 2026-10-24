import type { CommandResult, EditCommand } from '../Command.ts';
import { Group } from '../../domain/Group.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { ShapeContainer } from '../../domain/ShapeContainer.ts';
import { HistoryError, SvgEditorError } from '../../shared/errors.ts';

/** 把已有图形移动到目标组末尾，undo 放回原父容器与原下标。 */
export class AddToGroupCommand implements EditCommand {
  readonly kind = 'edit' as const;
  readonly name = 'addto';

  private readonly target: Group;
  private readonly shape: Shape;
  private sourceParent: ShapeContainer | null = null;
  private sourceIndex = -1;

  constructor(target: Group, shape: Shape) {
    this.target = target;
    this.shape = shape;
  }

  execute(): CommandResult {
    const parent = this.shape.parent;
    if (parent === null) {
      throw new HistoryError(`cannot add root shape: ${this.shape.id}`);
    }
    if (this.shape === this.target) {
      throw new SvgEditorError('cyclic-container', 'cannot add a container to itself');
    }
    if (this.shape instanceof Group && this.shape.contains(this.target)) {
      throw new SvgEditorError(
        'cyclic-container',
        `cannot move container into its own descendant: ${this.shape.id}`,
      );
    }

    this.sourceParent = parent;
    this.sourceIndex = parent.indexOf(this.shape);
    parent.remove(this.shape);
    this.target.append(this.shape);

    return { message: `${this.shape.type}#${this.shape.id} added to g#${this.target.id}` };
  }

  undo(): CommandResult {
    const parent = this.sourceParent;
    if (parent === null) {
      throw new HistoryError(`cannot undo addto: no saved parent for ${this.shape.id}`);
    }
    this.target.remove(this.shape);
    parent.append(this.shape, this.sourceIndex);
    return {
      message: `${this.shape.type}#${this.shape.id} moved back to ${parent.id}`,
    };
  }
}
