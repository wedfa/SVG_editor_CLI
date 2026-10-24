import type { EditCommand, CommandResult } from '../Command.ts';
import type { Shape } from '../../domain/Shape.ts';
import { captureShapeState, restoreShapeState, type ShapeState } from '../ShapeState.ts';
import { HistoryError } from '../../shared/errors.ts';

/**
 * 平移命令。对 Group 调用时由 Composite 递归到全部子孙，
 * 命令本身无需感知层级；用快照撤销可避免浮点累积误差。
 */
export class MoveShapeCommand implements EditCommand {
  readonly kind = 'edit' as const;
  readonly name = 'move';

  private readonly shape: Shape;
  private readonly dx: number;
  private readonly dy: number;
  private before: ShapeState[] | null = null;

  constructor(shape: Shape, dx: number, dy: number) {
    this.shape = shape;
    this.dx = dx;
    this.dy = dy;
  }

  execute(): CommandResult {
    this.before = captureShapeState(this.shape);
    this.shape.move(this.dx, this.dy);
    return { message: `${this.shape.type}#${this.shape.id} moved by (${this.dx},${this.dy})` };
  }

  undo(): CommandResult {
    if (this.before === null) {
      throw new HistoryError(`cannot undo move: no saved state for ${this.shape.id}`);
    }
    restoreShapeState(this.before);
    return {
      message: `${this.shape.type}#${this.shape.id} moved back by (${-this.dx},${-this.dy})`,
    };
  }
}
