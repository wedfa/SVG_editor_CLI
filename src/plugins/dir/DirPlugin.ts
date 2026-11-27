import type { CommandContext, CommandProvider } from '../../kernel/extensions/Command.ts';
import type { PluginContext } from '../../kernel/PluginContext.ts';
import { SvgEditorError } from '../../shared/errors.ts';
import type { DirectoryLister } from './DirectoryLister.ts';
import { NodeDirectoryLister } from './NodeDirectoryLister.ts';

/**
 * 命令插件 dir：列出 CLI 进程当前工作目录的直接子项。
 *
 * 目录访问通过 DirectoryLister 端口完成（默认注入 Node 适配器），
 * 因此命令逻辑可以用测试替身独立验证。
 */
export class DirPlugin {
  readonly name = 'dir';

  private readonly lister: DirectoryLister;

  constructor(lister: DirectoryLister) {
    this.lister = lister;
  }

  activate(context: PluginContext): void {
    context.commands.register(new DirCommandProvider(this.lister));
  }
}

/** 默认装配：使用真实文件系统的适配器。 */
export default new DirPlugin(new NodeDirectoryLister());

class DirCommandProvider implements CommandProvider {
  readonly names = ['dir'];

  readonly helpLines = [
    '    dir                          list files and folders in the working directory',
  ];

  private readonly lister: DirectoryLister;

  constructor(lister: DirectoryLister) {
    this.lister = lister;
  }

  run(_name: string, args: readonly { readonly value: string; readonly quoted: boolean }[], _context: CommandContext): string[] {
    if (args.length > 0) {
      throw new SvgEditorError('usage', 'usage: dir');
    }

    const target = process.cwd();
    let entries;
    try {
      entries = this.lister.list(target);
    } catch {
      return [`error: cannot read directory: ${target}`];
    }

    if (entries.length === 0) {
      return ['(empty directory)'];
    }

    const byName = (left: string, right: string): number =>
      left < right ? -1 : left > right ? 1 : 0;
    const directories = entries
      .filter((entry) => entry.kind === 'directory')
      .map((entry) => entry.name)
      .sort(byName);
    const files = entries
      .filter((entry) => entry.kind === 'file')
      .map((entry) => entry.name)
      .sort(byName);

    return [
      ...directories.map((name) => `[DIR]  ${name}`),
      ...files.map((name) => `[FILE] ${name}`),
    ];
  }
}
