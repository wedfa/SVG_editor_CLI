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
 * 相对路径以配置文件所在目录为基准，成功/失败都走同一注册路径。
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

    const snapshot = context.shapes.snapshot();
    const typesBefore = new Set(context.shapes.types());
    try {
      plugin.activate(context, entry.options);
    } catch (error) {
      context.shapes.restore(snapshot);
      if (error instanceof SvgEditorError && error.code === 'duplicate-shape-provider') {
        const duplicate = /already registered: (.+)$/.exec(error.message)?.[1] ?? 'unknown';
        errors.push(`error: duplicate registration: shapes/${duplicate}`);
      } else {
        errors.push(
          `error: plugin failed to activate: ${pluginLabel} (${reasonOf(error)})`,
        );
      }
      continue;
    }

    const declared = manifest?.contributes.shapes ?? plugin.contributes?.shapes ?? [];
    const registered = context.shapes.types().filter((type) => !typesBefore.has(type));
    if (!sameNames(declared, registered)) {
      context.shapes.restore(snapshot);
      errors.push(
        `error: plugin manifest mismatch: ${pluginLabel} (declared: ${formatNames(declared)}, registered: ${formatNames(registered)})`,
      );
    }
  }

  return { errors };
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
      contributes?: { shapes?: unknown };
    };
    if (typeof raw.name !== 'string') return null;
    const shapes = Array.isArray(raw.contributes?.shapes)
      ? raw.contributes.shapes.filter((name): name is string => typeof name === 'string')
      : [];
    return { name: raw.name, contributes: { shapes } };
  } catch {
    return null;
  }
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

function formatNames(names: readonly string[]): string {
  return `shapes=[${names.join(', ')}]`;
}
