import type { EditCommand, CommandResult } from '../Command.ts';
import type { Shape } from '../../domain/Shape.ts';
import { HistoryError } from '../../shared/errors.ts';

/**
 * 平移命令。增量语义天然可逆，因此 undo 不需要保存整份快照；
 * 对 Group 调用时由 Composite 递归到全部子孙，命令本身无需感知层级。
 */
export class MoveShapeCommand implements EditCommand {
  readonly kind = 'edit' as const;
  readonly name = 'move';

  private readonly shape: Shape;
  private readonly dx: number;
  private readonly dy: number;

  constructor(shape: Shape, dx: number, dy: number) {
    this.shape = shape;
    this.dx = dx;
    this.dy = dy;
  }

  execute(): CommandResult {
    this.shape.move(this.dx, this.dy);
    return { message: `${this.shape.type}#${this.shape.id} moved by (${this.dx},${this.dy})` };
  }

  undo(): CommandResult {
    if (this.shape.parent === null) {
      throw new HistoryError(`cannot undo move: ${this.shape.id} is no longer in the document`);
    }
    this.shape.move(-this.dx, -this.dy);
    return {
      message: `${this.shape.type}#${this.shape.id} moved back by (${-this.dx},${-this.dy})`,
    };
  }
}
