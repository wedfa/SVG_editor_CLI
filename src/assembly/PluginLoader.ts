import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import type { PluginContext } from '../kernel/PluginContext.ts';
import { SvgEditorError } from '../shared/errors.ts';

interface PluginConfigEntry {
  readonly module: string;
  readonly enabled?: boolean;
  readonly options?: Record<string, unknown>;
}

interface PluginConfig {
  readonly plugins?: readonly PluginConfigEntry[];
}

interface PluginContributions {
  readonly shapes?: readonly string[];
  readonly commands?: readonly string[];
  readonly decorators?: readonly string[];
  readonly attributes?: readonly string[];
}

interface PluginModule {
  activate(context: PluginContext, options?: Record<string, unknown>): void;
  readonly name?: string;
  readonly contributes?: PluginContributions;
}

interface PluginManifest {
  readonly name: string;
  readonly contributes: PluginContributions;
}

export interface PluginLoadResult {
  /** 以 error: 开头的失败消息；加载过程永不抛出，主程序继续运行。 */
  readonly errors: readonly string[];
}

/**
 * 按配置装配插件。
 *
 * 加载器只认模块路径与 contributes 声明，不硬编码任何具体插件；
 * 每次激活都在事务中完成：失败（重复注册、清单不一致、activate
 * 抛错）时回滚该插件的全部注册，保留已成功插件。
 */
export async function loadPlugins(
  configPath: string,
  context: PluginContext,
): Promise<PluginLoadResult> {
  const errors: string[] = [];
  let config: PluginConfig;
  try {
    config = JSON.parse(readFileSync(configPath, 'utf8')) as PluginConfig;
  } catch {
    return { errors: ['error: invalid plugin config'] };
  }
  if (config === null || typeof config !== 'object' || !Array.isArray(config.plugins)) {
    return { errors: ['error: invalid plugin config'] };
  }

  const baseDir = dirname(configPath);
  for (const entry of config.plugins) {
    if (!isValidEntry(entry) || entry.enabled === false) continue;

    const absolutePath = resolve(baseDir, entry.module);
    const manifest = readManifest(absolutePath);
    const pluginLabel = manifest?.name ?? entry.module;

    let namespace: { default?: unknown };
    try {
      namespace = (await import(pathToFileURL(absolutePath).href)) as { default?: unknown };
    } catch (error) {
      if (isModuleNotFound(error)) {
        errors.push(`error: plugin not found: ${entry.module}`);
      } else {
        errors.push(
          `error: plugin failed to activate: ${pluginLabel} (${reasonOf(error)})`,
        );
      }
      continue;
    }

    const plugin = namespace.default;
    if (!isPluginModule(plugin)) {
      errors.push(`error: plugin has no default export: ${entry.module}`);
      continue;
    }

    const snapshots = {
      shapes: context.shapes.snapshot(),
      commands: context.commands.snapshot(),
      decorators: context.decorators.snapshot(),
      attributes: context.attributes.snapshot(),
    };
    const before = {
      shapes: new Set(context.shapes.types()),
      commands: new Set(context.commands.names()),
      decorators: new Set(context.decorators.names()),
      attributes: new Set(context.attributes.names()),
    };

    try {
      plugin.activate(context, entry.options);
    } catch (error) {
      restoreAll(context, snapshots);
      errors.push(
        duplicateMessage(error) ??
          `error: plugin failed to activate: ${pluginLabel} (${reasonOf(error)})`,
      );
      continue;
    }

    const declared = {
      shapes: manifest?.contributes.shapes ?? plugin.contributes?.shapes ?? [],
      commands: manifest?.contributes.commands ?? plugin.contributes?.commands ?? [],
      decorators: manifest?.contributes.decorators ?? plugin.contributes?.decorators ?? [],
      attributes: manifest?.contributes.attributes ?? plugin.contributes?.attributes ?? [],
    };
    const registered = {
      shapes: context.shapes.types().filter((name) => !before.shapes.has(name)),
      commands: context.commands.names().filter((name) => !before.commands.has(name)),
      decorators: context.decorators.names().filter((name) => !before.decorators.has(name)),
      attributes: context.attributes.names().filter((name) => !before.attributes.has(name)),
    };

    if (
      !sameNames(declared.shapes, registered.shapes) ||
      !sameNames(declared.commands, registered.commands) ||
      !sameNames(declared.decorators, registered.decorators) ||
      !sameNames(declared.attributes, registered.attributes)
    ) {
      restoreAll(context, snapshots);
      errors.push(
        `error: plugin manifest mismatch: ${pluginLabel} (declared: ${formatNames('shapes', declared.shapes)} ${formatNames('commands', declared.commands)} ${formatNames('decorators', declared.decorators)} ${formatNames('attributes', declared.attributes)}, registered: ${formatNames('shapes', registered.shapes)} ${formatNames('commands', registered.commands)} ${formatNames('decorators', registered.decorators)} ${formatNames('attributes', registered.attributes)})`,
      );
    }
  }

  return { errors };
}

interface Snapshots {
  readonly shapes: ReturnType<PluginContext['shapes']['snapshot']>;
  readonly commands: ReturnType<PluginContext['commands']['snapshot']>;
  readonly decorators: ReturnType<PluginContext['decorators']['snapshot']>;
  readonly attributes: ReturnType<PluginContext['attributes']['snapshot']>;
}

function restoreAll(context: PluginContext, snapshots: Snapshots): void {
  context.shapes.restore(snapshots.shapes);
  context.commands.restore(snapshots.commands);
  context.decorators.restore(snapshots.decorators);
  context.attributes.restore(snapshots.attributes);
}

/** 重复注册错误换成规范的 registration 消息；其他错误返回 null。 */
function duplicateMessage(error: unknown): string | null {
  if (!(error instanceof SvgEditorError)) return null;
  const match = /already registered: (.+)$/.exec(error.message);
  if (match === null) return null;
  const name = match[1] ?? 'unknown';
  if (error.code === 'duplicate-shape-provider') return `error: duplicate registration: shapes/${name}`;
  if (error.code === 'duplicate-command') return `error: duplicate registration: commands/${name}`;
  if (error.code === 'duplicate-tree-decorator') {
    return `error: duplicate registration: decorators/${name}`;
  }
  if (error.code === 'duplicate-attribute-handler') {
    return `error: duplicate registration: attributes/${name}`;
  }
  return null;
}

function isValidEntry(entry: unknown): entry is PluginConfigEntry {
  return (
    typeof entry === 'object' &&
    entry !== null &&
    typeof (entry as { module?: unknown }).module === 'string' &&
    (entry as { module: string }).module.length > 0
  );
}

function isPluginModule(value: unknown): value is PluginModule {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { activate?: unknown }).activate === 'function'
  );
}

function readManifest(modulePath: string): PluginManifest | null {
  try {
    const raw = JSON.parse(readFileSync(resolve(dirname(modulePath), 'package.json'), 'utf8')) as {
      name?: unknown;
      contributes?: {
        shapes?: unknown;
        commands?: unknown;
        decorators?: unknown;
        attributes?: unknown;
      };
    };
    if (typeof raw.name !== 'string') return null;
    return {
      name: raw.name,
      contributes: {
        shapes: stringList(raw.contributes?.shapes),
        commands: stringList(raw.contributes?.commands),
        decorators: stringList(raw.contributes?.decorators),
        attributes: stringList(raw.contributes?.attributes),
      },
    };
  } catch {
    return null;
  }
}

function stringList(value: unknown): readonly string[] {
  return Array.isArray(value) ? value.filter((name): name is string => typeof name === 'string') : [];
}

function isModuleNotFound(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'ERR_MODULE_NOT_FOUND'
  );
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function sameNames(declared: readonly string[], registered: readonly string[]): boolean {
  return (
    declared.length === registered.length &&
    declared.every((name) => registered.includes(name))
  );
}

function formatNames(category: string, names: readonly string[]): string {
  return `${category}=[${names.join(', ')}]`;
}
