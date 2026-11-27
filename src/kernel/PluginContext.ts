import { CommandRegistry } from './CommandRegistry.ts';
import { ShapeRegistry } from './ShapeRegistry.ts';

/**
 * 插件装配上下文：插件只能通过这里注册能力。
 *
 * 已开放 ShapeProvider、Command 两个扩展点；TreeDecorator 与
 * AttributeHandler 的注册槽位将在各自的阶段加入，此处刻意留空。
 */
export class PluginContext {
  readonly shapes = new ShapeRegistry();
  readonly commands = new CommandRegistry();
}
