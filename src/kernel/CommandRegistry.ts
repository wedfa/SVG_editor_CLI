import type { CommandProvider } from './extensions/Command.ts';
import { SvgEditorError } from '../shared/errors.ts';

/**
 * 命令名注册表：扩展点 2 的调用入口。
 *
 * 内核通过它按名字分派，不再维护命令名白名单；重复注册会被拒绝。
 */
export class CommandRegistry {
  private readonly providerList: CommandProvider[] = [];
  private readonly byName = new Map<string, CommandProvider>();

  register(provider: CommandProvider): void {
    for (const name of provider.names) {
      if (this.byName.has(name)) {
        throw new SvgEditorError('duplicate-command', `command already registered: ${name}`);
      }
    }
    for (const name of provider.names) {
      this.byName.set(name, provider);
    }
    this.providerList.push(provider);
  }

  get(name: string): CommandProvider | undefined {
    return this.byName.get(name);
  }

  has(name: string): boolean {
    return this.byName.has(name);
  }

  names(): readonly string[] {
    return [...this.byName.keys()];
  }

  providers(): readonly CommandProvider[] {
    return this.providerList;
  }

  /** help 内容：整块文本 + 所有插件追加的命令行。 */
  helpText(): string {
    const parts: string[] = [];
    for (const provider of this.providerList) {
      if (provider.helpText !== undefined && provider.helpText.length > 0) {
        parts.push(provider.helpText);
      }
    }
    const lines: string[] = [];
    for (const provider of this.providerList) {
      if (provider.helpLines !== undefined) {
        lines.push(...provider.helpLines);
      }
    }
    if (lines.length > 0) {
      parts.push(['  Additional commands', ...lines].join('\n'));
    }
    return parts.join('\n\n');
  }

  snapshot(): readonly CommandProvider[] {
    return [...this.providerList];
  }

  restore(snapshot: readonly CommandProvider[]): void {
    this.providerList.length = 0;
    this.byName.clear();
    for (const provider of snapshot) {
      this.register(provider);
    }
  }
}
