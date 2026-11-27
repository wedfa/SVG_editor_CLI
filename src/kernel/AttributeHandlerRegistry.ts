import type { AttributeHandler } from './extensions/AttributeHandler.ts';
import type { Shape } from '../domain/Shape.ts';
import { SvgEditorError } from '../shared/errors.ts';

/**
 * 属性处理器注册表：扩展点 4 的调用入口。
 *
 * find 返回所有命中的处理器；是否允许“多个命中”由内核决定
 * （当前实现选择拒绝，避免未定义的覆盖）。
 */
export class AttributeHandlerRegistry {
  private readonly handlerList: AttributeHandler[] = [];
  private readonly byName = new Map<string, AttributeHandler>();

  register(handler: AttributeHandler): void {
    if (this.byName.has(handler.name)) {
      throw new SvgEditorError(
        'duplicate-attribute-handler',
        `attribute handler already registered: ${handler.name}`,
      );
    }
    this.byName.set(handler.name, handler);
    this.handlerList.push(handler);
  }

  find(shape: Shape, attr: string): readonly AttributeHandler[] {
    return this.handlerList.filter((handler) => handler.handles(shape, attr));
  }

  names(): readonly string[] {
    return [...this.byName.keys()];
  }

  all(): readonly AttributeHandler[] {
    return this.handlerList;
  }

  snapshot(): readonly AttributeHandler[] {
    return [...this.handlerList];
  }

  restore(snapshot: readonly AttributeHandler[]): void {
    this.handlerList.length = 0;
    this.byName.clear();
    for (const handler of snapshot) {
      this.register(handler);
    }
  }
}
