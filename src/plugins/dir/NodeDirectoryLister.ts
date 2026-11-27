import { readdirSync } from 'node:fs';

import type { DirectoryEntry, DirectoryLister } from './DirectoryLister.ts';

/**
 * 文件系统适配器（Adapter 模式的 Adapter）：把 node:fs 的 Dirent
 * 适配成插件使用的 DirectoryEntry。
 *
 * 符号链接等特殊项不跟随目标，按普通文件显示。
 */
export class NodeDirectoryLister implements DirectoryLister {
  list(directoryPath: string): readonly DirectoryEntry[] {
    return readdirSync(directoryPath, { withFileTypes: true }).map((entry) => ({
      name: entry.name,
      kind: entry.isDirectory() ? 'directory' : 'file',
    }));
  }
}
