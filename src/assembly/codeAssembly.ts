import { PluginContext } from '../kernel/PluginContext.ts';
import { BoxAttributePlugin } from '../plugins/box-attributes/BoxAttributePlugin.ts';
import { BoxPlugin } from '../plugins/box/BoxPlugin.ts';
import { BuiltinCommandsPlugin } from '../plugins/commands-builtin/BuiltinCommandsPlugin.ts';
import { BuiltinShapesPlugin } from '../plugins/builtin/BuiltinShapesPlugin.ts';
import { DirPlugin } from '../plugins/dir/DirPlugin.ts';
import { NodeDirectoryLister } from '../plugins/dir/NodeDirectoryLister.ts';
import { StatsPlugin } from '../plugins/stats/StatsPlugin.ts';
import { TreeStarPlugin } from '../plugins/tree-star/TreeStarPlugin.ts';

export interface CodeAssemblyOptions {
  /** 是否装入新增的可选插件；关闭后与 Phase 1 行为一致。 */
  readonly optionalPlugins: boolean;
}

/**
 * 方式 A：代码装配（composition root 显式实例化插件）。
 *
 * 接入新插件时只改本文件一行；内核、加载器与其他插件都不改。
 * 内置实现同样走注册路径，没有特殊待遇。
 */
export function activateCodePlugins(
  context: PluginContext,
  options: CodeAssemblyOptions,
): void {
  new BuiltinShapesPlugin().activate(context);
  new BuiltinCommandsPlugin().activate(context);
  if (!options.optionalPlugins) return;

  new BoxPlugin().activate(context);
  new BoxAttributePlugin().activate(context);
  new StatsPlugin().activate(context);
  new DirPlugin(new NodeDirectoryLister()).activate(context);
  new TreeStarPlugin().activate(context);
}
