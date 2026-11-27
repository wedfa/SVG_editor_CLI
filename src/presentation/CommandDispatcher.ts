import { CommandParser, type ParsedCommand } from './parser/CommandParser.ts';
import type { CommandRegistry } from '../kernel/CommandRegistry.ts';
import type { CommandContext } from '../kernel/extensions/Command.ts';

/**
 * 内核命令分发器：解析一行，按名字查注册表，交给对应插件执行。
 *
 * 它不认识任何具体命令，也不依赖具体实现；未知命令、缺少文档等
 * 语义都由命令插件自己决定。
 */
export class CommandDispatcher {
  private readonly context: CommandContext;
  private readonly commands: CommandRegistry;
  private readonly parser = new CommandParser();

  constructor(context: CommandContext, commands: CommandRegistry) {
    this.context = context;
    this.commands = commands;
  }

  dispatch(line: string): string[] {
    let parsed: ParsedCommand | null;
    try {
      parsed = this.parser.parse(line);
    } catch (error) {
      return [errorLine(error)];
    }
    if (parsed === null) {
      return [];
    }

    const provider = this.commands.get(parsed.name);
    if (provider === undefined) {
      return [`error: unknown command: ${parsed.name}`];
    }

    try {
      return provider.run(parsed.name, parsed.args, this.context);
    } catch (error) {
      return [errorLine(error)];
    }
  }
}

function errorLine(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return `error: ${message}`;
}
