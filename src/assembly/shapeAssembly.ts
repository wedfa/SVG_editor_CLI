import { fileURLToPath } from 'node:url';

import { PluginContext } from '../kernel/PluginContext.ts';
import type { ShapeRegistry } from '../kernel/ShapeRegistry.ts';
import { BuiltinShapesPlugin } from '../plugins/builtin/BuiltinShapesPlugin.ts';
import { BoxPlugin } from '../plugins/box/BoxPlugin.ts';
import { loadPlugins } from './PluginLoader.ts';
import { SHAPE_ASSEMBLY } from './selection.ts';

/** 仓库根的插件清单；配置装配以此为准。 */
function defaultConfigPath(): string {
  return fileURLToPath(new URL('../../plugins.config.json', import.meta.url));
}

/**
 * 按装配方式选择处决定的方式，装配 ShapeProvider 扩展点。
 *
 * 两种方式共用同一套扩展点接口与同一条注册路径，差别只在
 * “谁来实例化插件、装哪些插件”。
 */
export async function assembleShapes(configPath?: string): Promise<ShapeRegistry> {
  const context = new PluginContext();

  switch (SHAPE_ASSEMBLY) {
    case 'code':
      new BuiltinShapesPlugin().activate(context);
      new BoxPlugin().activate(context);
      return context.shapes;
    case 'config': {
      const result = await loadPlugins(configPath ?? defaultConfigPath(), context);
      for (const message of result.errors) console.error(message);
      return context.shapes;
    }
  }
}
