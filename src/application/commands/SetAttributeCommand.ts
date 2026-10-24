import type { CommandResult, EditCommand } from '../Command.ts';
import type { Shape, AttributeValue } from '../../domain/Shape.ts';
import { captureShapeState, restoreShapeState, type ShapeState } from '../ShapeState.ts';
import { HistoryError } from '../../shared/errors.ts';

function displayValue(name: string, value: AttributeValue): string {
  const text = String(value);
  return name === 'text' ? `text="${text}"` : `${name}=${text}`;
}

/** 设置单个属性；撤销依赖设置前的属性快照（包括“原本没有该样式”的情况）。 */
export class SetAttributeCommand implements EditCommand {
  readonly kind = 'edit' as const;
  readonly name = 'set';

  private readonly shape: Shape;
  private readonly attribute: string;
  private readonly value: AttributeValue;
  private before: ShapeState[] | null = null;

  constructor(shape: Shape, attribute: string, value: AttributeValue) {
    this.shape = shape;
    this.attribute = attribute;
    this.value = value;
  }

  execute(): CommandResult {
    this.before = captureShapeState(this.shape);
    this.shape.setAttribute(this.attribute, this.value);
    return {
      message: `${this.shape.type}#${this.shape.id} updated: ${displayValue(this.attribute, this.value)}`,
    };
  }

  undo(): CommandResult {
    if (this.before === null) {
      throw new HistoryError(`cannot undo set: no saved state for ${this.shape.id}`);
    }
    restoreShapeState(this.before);
    return {
      message: `${this.shape.type}#${this.shape.id} restored: ${this.attribute}`,
    };
  }
}
