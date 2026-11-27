import type { CommandRegistry } from '../CommandRegistry.ts';
import type { EditorSession } from '../../application/EditorSession.ts';
import type { DocumentReader } from '../../application/ports/DocumentReader.ts';
import type { DocumentWriter } from '../../application/ports/DocumentWriter.ts';
import type { ShapeRegistry } from '../ShapeRegistry.ts';
import type { TreeDecoratorRegistry } from '../TreeDecoratorRegistry.ts';
import type { AttributeHandlerRegistry } from '../AttributeHandlerRegistry.ts';

/**
 * 命令参数：保留“是否带引号”，供位置敏感的参数（如 create 的 in 子句）判断。
 */
export interface CommandToken {
  readonly value: string;
  readonly quoted: boolean;
}

/** 命令执行时可用的内核公开能力。 */
export interface CommandContext {
  readonly session: EditorSession;
  readonly reader: DocumentReader;
  readonly writer: DocumentWriter;
  readonly shapes: ShapeRegistry;
  readonly commands: CommandRegistry;
  readonly decorators: TreeDecoratorRegistry;
  readonly attributeHandlers: AttributeHandlerRegistry;
}

/**
 * 扩展点 2：一条命令。
 *
 * 内核只按名字查表并调用 run；help 由各插件声明自己的段落。
 * 新增命令只需注册新的 provider，内核与既有插件都不改。
 */
export interface CommandProvider {
  /** 该插件负责的命令名。 */
  readonly names: readonly string[];
  /** 整块 help 文本（通常只有内置命令插件使用）。 */
  readonly helpText?: string;
  /** 追加到 help 的额外命令行。 */
  readonly helpLines?: readonly string[];
  run(name: string, args: readonly CommandToken[], context: CommandContext): string[];
}
