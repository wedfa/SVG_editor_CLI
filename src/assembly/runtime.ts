import { fileURLToPath } from 'node:url';

import { EditorSession } from '../application/EditorSession.ts';
import { PluginContext } from '../kernel/PluginContext.ts';
import type { CommandRegistry } from '../kernel/CommandRegistry.ts';
import type { ShapeRegistry } from '../kernel/ShapeRegistry.ts';
import type { TreeDecoratorRegistry } from '../kernel/TreeDecoratorRegistry.ts';
import { activateCodePlugins } from './codeAssembly.ts';
import { loadPlugins } from './PluginLoader.ts';
import { DEFAULT_ASSEMBLY, DEFAULT_OPTIONAL_PLUGINS, type AssemblyMode } from './selection.ts';

export interface RuntimeOptions {
  /** 装配方式；默认由 selection.ts 的 DEFAULT_ASSEMBLY 决定。 */
  readonly mode?: AssemblyMode;
  /** 配置装配使用的清单路径；缺省为仓库根 plugins.config.json。 */
  readonly configPath?: string;
  /** 代码装配是否装入可选插件；--builtins-only 时为 false。 */
  readonly optionalPlugins?: boolean;
}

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
 * 两种方式共用同一套扩展点接口与同一条注册路径，差别只在
 * “谁来实例化插件、装哪些插件”。
 */
export async function assembleRuntime(
  session: EditorSession = new EditorSession(),
  options: RuntimeOptions = {},
): Promise<Runtime> {
  const context = new PluginContext(session);
  const mode = options.mode ?? DEFAULT_ASSEMBLY;

  if (mode === 'config') {
    const result = await loadPlugins(options.configPath ?? defaultConfigPath(), context);
    for (const message of result.errors) {
      console.error(message);
    }
  } else {
    activateCodePlugins(context, {
      optionalPlugins: options.optionalPlugins ?? DEFAULT_OPTIONAL_PLUGINS,
    });
  }

  return {
    shapes: context.shapes,
    commands: context.commands,
    decorators: context.decorators,
    context,
  };
}
