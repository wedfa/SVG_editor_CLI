import { AttributeHandlerRegistry } from './AttributeHandlerRegistry.ts';
import { CommandRegistry } from './CommandRegistry.ts';
import { ShapeRegistry } from './ShapeRegistry.ts';
import { TreeDecoratorRegistry } from './TreeDecoratorRegistry.ts';
import type { EditorSession } from '../application/EditorSession.ts';

/**
 * 插件装配上下文：插件只能通过这里注册能力。
 *
 * 四个扩展点（ShapeProvider、Command、TreeDecorator、AttributeHandler）
 * 的注册入口都在这里，内核与具体实现互不认识。
 */
export class PluginContext {
  readonly session: EditorSession;
  readonly shapes = new ShapeRegistry();
  readonly commands = new CommandRegistry();
  readonly decorators = new TreeDecoratorRegistry();
  readonly attributes = new AttributeHandlerRegistry();

  constructor(session: EditorSession) {
    this.session = session;
  }
}
