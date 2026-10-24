import type { CommandResult, EditCommand } from '../Command.ts';
import type { Shape } from '../../domain/Shape.ts';
import { captureShapeState, restoreShapeState, type ShapeState } from '../ShapeState.ts';
import { HistoryError, SvgEditorError } from '../../shared/errors.ts';
import { formatNumber } from '../../shared/format.ts';

/** 等比缩放；用属性快照撤销，避免浮点乘除引入误差。 */
export class ScaleShapeCommand implements EditCommand {
  readonly kind = 'edit' as const;
  readonly name = 'scale';

  private readonly shape: Shape;
  private readonly factor: number;
  private before: ShapeState[] | null = null;

  constructor(shape: Shape, factor: number) {
    this.shape = shape;
    this.factor = factor;
  }

  execute(): CommandResult {
    if (!Number.isFinite(this.factor) || this.factor <= 0) {
      throw new SvgEditorError('invalid-scale', 'scale factor must be positive');
    }
    this.before = captureShapeState(this.shape);
    this.shape.scale(this.factor);
    return {
      message: `${this.shape.type}#${this.shape.id} scaled by ${formatNumber(this.factor)}`,
    };
  }

  undo(): CommandResult {
    if (this.before === null) {
      throw new HistoryError(`cannot undo scale: no saved state for ${this.shape.id}`);
    }
    restoreShapeState(this.before);
    return { message: `${this.shape.type}#${this.shape.id} scale undone` };
  }
}
