import { fileURLToPath } from 'node:url';

import { PluginContext } from '../kernel/PluginContext.ts';
import type { CommandRegistry } from '../kernel/CommandRegistry.ts';
import type { ShapeRegistry } from '../kernel/ShapeRegistry.ts';
import { BoxPlugin } from '../plugins/box/BoxPlugin.ts';
import { BuiltinCommandsPlugin } from '../plugins/commands-builtin/BuiltinCommandsPlugin.ts';
import { BuiltinShapesPlugin } from '../plugins/builtin/BuiltinShapesPlugin.ts';
import { DirPlugin } from '../plugins/dir/DirPlugin.ts';
import { NodeDirectoryLister } from '../plugins/dir/NodeDirectoryLister.ts';
import { StatsPlugin } from '../plugins/stats/StatsPlugin.ts';
import { loadPlugins } from './PluginLoader.ts';
import { COMMAND_ASSEMBLY, SHAPE_ASSEMBLY } from './selection.ts';

export interface Runtime {
  readonly shapes: ShapeRegistry;
  readonly commands: CommandRegistry;
  readonly context: PluginContext;
}

/** 仓库根的插件清单。 */
export function defaultConfigPath(): string {
  return fileURLToPath(new URL('../../plugins.config.json', import.meta.url));
}

/**
 * 装配全部扩展点。
 *
 * 每个扩展点在 selection.ts 里单独选择装配方式；配置装配的插件
 * 全部通过同一份 plugins.config.json 与同一个加载器装入。
 */
export async function assembleRuntime(configPath?: string): Promise<Runtime> {
  const context = new PluginContext();

  if (SHAPE_ASSEMBLY === 'config' || COMMAND_ASSEMBLY === 'config') {
    const result = await loadPlugins(configPath ?? defaultConfigPath(), context);
    for (const message of result.errors) {
      console.error(message);
    }
  }

  if (SHAPE_ASSEMBLY === 'code') {
    new BuiltinShapesPlugin().activate(context);
    new BoxPlugin().activate(context);
  }

  if (COMMAND_ASSEMBLY === 'code') {
    new BuiltinCommandsPlugin().activate(context);
    new StatsPlugin().activate(context);
    new DirPlugin(new NodeDirectoryLister()).activate(context);
  }

  return { shapes: context.shapes, commands: context.commands, context };
}
