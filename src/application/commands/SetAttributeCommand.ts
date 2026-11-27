import type { CommandResult, EditCommand } from '../Command.ts';
import type { Shape, AttributeValue } from '../../domain/Shape.ts';
import type { AttributeHandlerRegistry } from '../../kernel/AttributeHandlerRegistry.ts';
import { captureShapeState, restoreShapeState, type ShapeState } from '../ShapeState.ts';
import { HistoryError, SvgEditorError } from '../../shared/errors.ts';

function displayValue(name: string, value: AttributeValue): string {
  const text = String(value);
  return name === 'text' ? `text="${text}"` : `${name}=${text}`;
}

/**
 * 设置单个属性。
 *
 * 处理器路径与默认路径共用同一个“执行前子树快照”：
 * 一次 set 无论改了多少个子部件，都是一个 undo 单元；处理器抛错时
 * 用同一快照回滚，历史栈不受影响（execute 抛出即不入栈）。
 */
export class SetAttributeCommand implements EditCommand {
  readonly kind = 'edit' as const;
  readonly name = 'set';

  private readonly shape: Shape;
  private readonly attribute: string;
  private readonly value: AttributeValue;
  private readonly handlers: AttributeHandlerRegistry;
  private before: ShapeState[] | null = null;

  constructor(
    shape: Shape,
    attribute: string,
    value: AttributeValue,
    handlers: AttributeHandlerRegistry,
  ) {
    this.shape = shape;
    this.attribute = attribute;
    this.value = value;
    this.handlers = handlers;
  }

  execute(): CommandResult {
    const before = captureShapeState(this.shape);
    this.before = before;

    const matched = this.handlers.find(this.shape, this.attribute);
    if (matched.length > 1) {
      const names = matched.map((handler) => handler.name).join(', ');
      throw new SvgEditorError(
        'ambiguous-attribute-handler',
        `multiple handlers for attribute: ${this.attribute} (${names})`,
      );
    }

    const handler = matched[0];
    if (handler !== undefined) {
      try {
        handler.apply(this.shape, this.attribute, String(this.value));
      } catch (error) {
        restoreShapeState(before);
        throw error;
      }
    } else {
      this.shape.setAttribute(this.attribute, this.value);
    }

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
