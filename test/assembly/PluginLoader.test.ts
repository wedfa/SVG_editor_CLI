import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { EditorSession } from '../../src/application/EditorSession.ts';
import { loadPlugins } from '../../src/assembly/PluginLoader.ts';
import { PluginContext } from '../../src/kernel/PluginContext.ts';

interface Workspace {
  readonly dir: string;
  write(relativePath: string, content: string): void;
  config(entries: unknown): string;
  cleanup(): void;
}

function workspace(): Workspace {
  const dir = mkdtempSync(join(tmpdir(), 'svg-plugins-'));
  return {
    dir,
    write(relativePath, content) {
      const absolute = join(dir, relativePath);
      mkdirSync(dirname(absolute), { recursive: true });
      writeFileSync(absolute, content);
    },
    config(entries) {
      const path = join(dir, 'plugins.config.json');
      writeFileSync(path, JSON.stringify({ plugins: entries }));
      return path;
    },
    cleanup() {
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

function pluginModule(source: string): string {
  return source;
}

function writePlugin(
  space: Workspace,
  id: string,
  name: string,
  source: string,
  contributes: Record<string, string[]>,
): string {
  space.write(
    `plugins/${id}/package.json`,
    JSON.stringify({ name, type: 'module', contributes }),
  );
  space.write(`plugins/${id}/index.mjs`, pluginModule(source));
  return `./plugins/${id}/index.mjs`;
}

function load(space: Workspace, entries: unknown[]) {
  const context = new PluginContext(new EditorSession());
  const configPath = space.config(entries);
  return { context, configPath };
}

test('loader: 配置非法时报告 invalid plugin config', async () => {
  const space = workspace();
  try {
    space.write('plugins.config.json', '{ not json');
    const context = new PluginContext(new EditorSession());
    const result = await loadPlugins(join(space.dir, 'plugins.config.json'), context);
    assert.deepEqual(result.errors, ['error: invalid plugin config']);
  } finally {
    space.cleanup();
  }
});

test('loader: 模块找不到', async () => {
  const space = workspace();
  try {
    const { configPath, context } = load(space, [{ module: './plugins/missing/index.mjs' }]);
    const result = await loadPlugins(configPath, context);
    assert.deepEqual(result.errors, ['error: plugin not found: ./plugins/missing/index.mjs']);
  } finally {
    space.cleanup();
  }
});

test('loader: 没有默认导出', async () => {
  const space = workspace();
  try {
    const moduleId = writePlugin(space, 'noexport', '@test/noexport', 'export const value = 1;', { commands: ['x'] });
    const { configPath, context } = load(space, [{ module: moduleId }]);
    const result = await loadPlugins(configPath, context);
    assert.deepEqual(result.errors, [`error: plugin has no default export: ${moduleId}`]);
  } finally {
    space.cleanup();
  }
});

test('loader: contributes 与实注册不一致时回滚并报错', async () => {
  const space = workspace();
  try {
    const moduleId = writePlugin(
      space,
      'mismatch',
      '@test/mismatch',
      "export default { activate(context) { context.commands.register({ names: ['actual'], run: () => ['ok'] }); } };",
      { commands: ['declared'] },
    );
    const { configPath, context } = load(space, [{ module: moduleId }]);
    const result = await loadPlugins(configPath, context);

    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0] ?? '', /^error: plugin manifest mismatch: @test\/mismatch \(declared: .*commands=\[declared\].*registered: .*commands=\[actual\].*\)$/);
    assert.equal(context.commands.has('actual'), false);
  } finally {
    space.cleanup();
  }
});

test('loader: activate 抛错时报告失败并回滚', async () => {
  const space = workspace();
  try {
    const moduleId = writePlugin(
      space,
      'broken',
      '@test/broken',
      "export default { activate() { throw new Error('boom'); } };",
      { commands: ['x'] },
    );
    const { configPath, context } = load(space, [{ module: moduleId }]);
    const result = await loadPlugins(configPath, context);
    assert.deepEqual(result.errors, ['error: plugin failed to activate: @test/broken (boom)']);
  } finally {
    space.cleanup();
  }
});

test('loader: activate 中途抛错时回滚已注册的形状', async () => {
  const space = workspace();
  try {
    const moduleId = writePlugin(
      space,
      'half',
      '@test/half',
      `const provider = {
  type: 'demo',
  xmlTag: 'rect',
  create: () => { throw new Error('unused'); },
  restore: () => { throw new Error('unused'); },
};
export default { activate(context) { context.shapes.register(provider); throw new Error('half'); } };`,
      { shapes: ['demo'] },
    );
    const { configPath, context } = load(space, [{ module: moduleId }]);
    const result = await loadPlugins(configPath, context);

    assert.deepEqual(result.errors, ['error: plugin failed to activate: @test/half (half)']);
    assert.deepEqual([...context.shapes.types()], []);
  } finally {
    space.cleanup();
  }
});

test('loader: 重复注册被拒绝，且该插件的其他注册一并回滚', async () => {
  const space = workspace();
  try {
    const firstId = writePlugin(
      space,
      'first',
      '@test/first',
      "export default { activate(context) { context.commands.register({ names: ['dup'], run: () => ['first'] }); } };",
      { commands: ['dup'] },
    );
    const secondId = writePlugin(
      space,
      'second',
      '@test/second',
      `export default {
  activate(context) {
    context.commands.register({ names: ['extra'], run: () => ['extra'] });
    context.commands.register({ names: ['dup'], run: () => ['second'] });
  },
};`,
      { commands: ['extra', 'dup'] },
    );
    const { configPath, context } = load(space, [{ module: firstId }, { module: secondId }]);
    const result = await loadPlugins(configPath, context);

    assert.deepEqual(result.errors, ['error: duplicate registration: commands/dup']);
    assert.equal(context.commands.has('dup'), true);
    assert.equal(context.commands.has('extra'), false);
  } finally {
    space.cleanup();
  }
});

test('loader: enabled=false 完全跳过', async () => {
  const space = workspace();
  try {
    const moduleId = writePlugin(
      space,
      'off',
      '@test/off',
      "export default { activate(context) { context.commands.register({ names: ['never'], run: () => [] }); } };",
      { commands: ['never'] },
    );
    const { configPath, context } = load(space, [{ module: moduleId, enabled: false }]);
    const result = await loadPlugins(configPath, context);

    assert.deepEqual(result.errors, []);
    assert.equal(context.commands.has('never'), false);
  } finally {
    space.cleanup();
  }
});
