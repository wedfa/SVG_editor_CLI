import { PluginContext } from '../kernel/PluginContext.ts';
import type { ShapeRegistry } from '../kernel/ShapeRegistry.ts';
import { BuiltinShapesPlugin } from '../plugins/builtin/BuiltinShapesPlugin.ts';
import { BoxPlugin } from '../plugins/box/BoxPlugin.ts';
import { SHAPE_ASSEMBLY } from './selection.ts';

/**
 * 按装配方式选择处决定的方式，装配 ShapeProvider 扩展点。
 *
 * 插件只通过 PluginContext 注册；这里不写任何“按名字分支”的扩展逻辑，
 * 内置图形同样走注册路径。
 */
export function assembleShapes(): ShapeRegistry {
  const context = new PluginContext();

  if (SHAPE_ASSEMBLY === 'code') {
    new BuiltinShapesPlugin().activate(context);
    new BoxPlugin().activate(context);
    return context.shapes;
  }

  throw new Error('config assembly is not implemented yet');
}
