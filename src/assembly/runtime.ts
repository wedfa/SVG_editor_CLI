import { fileURLToPath } from 'node:url';

import { EditorSession } from '../application/EditorSession.ts';
import { PluginContext } from '../kernel/PluginContext.ts';
import type { CommandRegistry } from '../kernel/CommandRegistry.ts';
import type { ShapeRegistry } from '../kernel/ShapeRegistry.ts';
import type { TreeDecoratorRegistry } from '../kernel/TreeDecoratorRegistry.ts';
import { BoxAttributePlugin } from '../plugins/box-attributes/BoxAttributePlugin.ts';
import { BoxPlugin } from '../plugins/box/BoxPlugin.ts';
import { BuiltinCommandsPlugin } from '../plugins/commands-builtin/BuiltinCommandsPlugin.ts';
import { BuiltinShapesPlugin } from '../plugins/builtin/BuiltinShapesPlugin.ts';
import { DirPlugin } from '../plugins/dir/DirPlugin.ts';
import { NodeDirectoryLister } from '../plugins/dir/NodeDirectoryLister.ts';
import { StatsPlugin } from '../plugins/stats/StatsPlugin.ts';
import { TreeStarPlugin } from '../plugins/tree-star/TreeStarPlugin.ts';
import { loadPlugins } from './PluginLoader.ts';
import { ATTRIBUTE_ASSEMBLY, COMMAND_ASSEMBLY, SHAPE_ASSEMBLY, TREE_ASSEMBLY } from './selection.ts';

export interface Runtime {
  readonly shapes: ShapeRegistry;
  readonly commands: CommandRegistry;
  readonly decorators: TreeDecoratorRegistry;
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
export async function assembleRuntime(
  session: EditorSession = new EditorSession(),
  configPath?: string,
): Promise<Runtime> {
  const context = new PluginContext(session);

  if (
    SHAPE_ASSEMBLY === 'config' ||
    COMMAND_ASSEMBLY === 'config' ||
    TREE_ASSEMBLY === 'config' ||
    ATTRIBUTE_ASSEMBLY === 'config'
  ) {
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

  if (TREE_ASSEMBLY === 'code') {
    new TreeStarPlugin().activate(context);
  }

  if (ATTRIBUTE_ASSEMBLY === 'code') {
    new BoxAttributePlugin().activate(context);
  }

  return {
    shapes: context.shapes,
    commands: context.commands,
    decorators: context.decorators,
    context,
  };
}
