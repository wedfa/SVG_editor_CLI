import { CommandRegistry } from './CommandRegistry.ts';
import { ShapeRegistry } from './ShapeRegistry.ts';
import { TreeDecoratorRegistry } from './TreeDecoratorRegistry.ts';
import type { EditorSession } from '../application/EditorSession.ts';

/**
 * 插件装配上下文：插件只能通过这里注册能力。
 *
 * 已开放 ShapeProvider、Command、TreeDecorator 三个扩展点；
 * AttributeHandler 的注册槽位将在后续阶段加入。
 */
export class PluginContext {
  readonly session: EditorSession;
  readonly shapes = new ShapeRegistry();
  readonly commands = new CommandRegistry();
  readonly decorators = new TreeDecoratorRegistry();

  constructor(session: EditorSession) {
    this.session = session;
  }
}
