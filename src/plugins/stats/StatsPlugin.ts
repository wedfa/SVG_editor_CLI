import { Group } from '../../domain/Group.ts';
import type { Shape } from '../../domain/Shape.ts';
import type { CommandContext, CommandProvider } from '../../kernel/extensions/Command.ts';
import type { PluginContext } from '../../kernel/PluginContext.ts';
import { SvgEditorError } from '../../shared/errors.ts';

/**
 * 命令插件 stats：按首次出现顺序统计叶子图形类型与容器数量。
 *
 * 不修改文档，因此不进入 undo 栈；容器只按结构判定（Group），
 * 不需要认识 box 之类的具体类型。
 */
export class StatsPlugin {
  readonly name = 'stats';

  activate(context: PluginContext): void {
    context.commands.register(new StatsCommandProvider());
  }
}

export default new StatsPlugin();

class StatsCommandProvider implements CommandProvider {
  readonly names = ['stats'];

  readonly helpLines = [
    '    stats                        count leaf shapes and containers',
  ];

  run(_name: string, args: readonly { readonly value: string; readonly quoted: boolean }[], context: CommandContext): string[] {
    if (args.length > 0) {
      throw new SvgEditorError('usage', 'usage: stats');
    }
    if (!context.session.hasDocument) {
      throw new SvgEditorError('no-document', "no document. use 'init' or 'read' first");
    }

    const document = context.session.document;
    const counts = new Map<string, number>();
    let total = 0;
    let containers = 0;

    const walk = (shape: Shape): void => {
      if (shape instanceof Group) {
        containers += 1;
        for (const child of shape.children) {
          walk(child);
        }
        return;
      }
      counts.set(shape.type, (counts.get(shape.type) ?? 0) + 1);
      total += 1;
    };

    for (const child of document.root.children) {
      walk(child);
    }

    const parts = [...counts.entries()].map(([type, count]) => `${type}: ${count}`);
    parts.push(`(total ${total}, containers ${containers})`);
    return [parts.join('  ')];
  }
}
