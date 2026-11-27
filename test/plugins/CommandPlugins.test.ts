import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { EditorSession } from '../../src/application/EditorSession.ts';
import { CommandDispatcher } from '../../src/presentation/CommandDispatcher.ts';
import { PluginContext } from '../../src/kernel/PluginContext.ts';
import { SvgReader } from '../../src/infrastructure/svg/SvgReader.ts';
import { SvgWriter } from '../../src/infrastructure/svg/SvgWriter.ts';
import { BuiltinCommandsPlugin } from '../../src/plugins/commands-builtin/BuiltinCommandsPlugin.ts';
import { BuiltinShapesPlugin } from '../../src/plugins/builtin/BuiltinShapesPlugin.ts';
import { BoxPlugin } from '../../src/plugins/box/BoxPlugin.ts';
import { StatsPlugin } from '../../src/plugins/stats/StatsPlugin.ts';
import { DirPlugin } from '../../src/plugins/dir/DirPlugin.ts';
import { NodeDirectoryLister } from '../../src/plugins/dir/NodeDirectoryLister.ts';
import type { DirectoryEntry, DirectoryLister } from '../../src/plugins/dir/DirectoryLister.ts';

interface Harness {
  readonly dispatcher: CommandDispatcher;
  readonly session: EditorSession;
}

function buildHarness(options: { stats?: boolean; dirLister?: DirectoryLister } = {}): Harness {
  const session = new EditorSession();
  const context = new PluginContext(session);
  new BuiltinShapesPlugin().activate(context);
  new BoxPlugin().activate(context);
  new BuiltinCommandsPlugin().activate(context);
  if (options.stats !== false) {
    new StatsPlugin().activate(context);
  }
  if (options.dirLister !== undefined) {
    new DirPlugin(options.dirLister).activate(context);
  }

  const reader = new SvgReader(context.shapes);
  const writer = new SvgWriter();
  const dispatcher = new CommandDispatcher(
    {
      session,
      reader,
      writer,
      shapes: context.shapes,
      commands: context.commands,
      decorators: context.decorators,
      attributeHandlers: context.attributes,
    },
    context.commands,
  );
  return { dispatcher, session };
}

class FakeLister implements DirectoryLister {
  private readonly entries: readonly DirectoryEntry[] | Error;

  constructor(entries: readonly DirectoryEntry[] | Error) {
    this.entries = entries;
  }

  list(): readonly DirectoryEntry[] {
    if (this.entries instanceof Error) {
      throw this.entries;
    }
    return this.entries;
  }
}

test('stats: 按首次出现顺序统计叶子，容器计入 containers', () => {
  const { dispatcher } = buildHarness();
  dispatcher.dispatch('init 400 200');
  dispatcher.dispatch('create g flow');
  dispatcher.dispatch('create rect r1 0 0 10 10 in flow');
  dispatcher.dispatch('create circle c1 0 0 5 in flow');
  dispatcher.dispatch('create box n1 20 20 80 40 "标签"');
  dispatcher.dispatch('create text t1 0 0 "hello"');

  assert.deepEqual(dispatcher.dispatch('stats'), [
    'rect: 2  circle: 1  text: 2  (total 5, containers 2)',
  ]);
});

test('stats: 空文档只有汇总部分', () => {
  const { dispatcher } = buildHarness();
  dispatcher.dispatch('init 100 100');
  assert.deepEqual(dispatcher.dispatch('stats'), ['(total 0, containers 0)']);
});

test('stats: 统计不进入 undo 栈', () => {
  const { dispatcher, session } = buildHarness();
  dispatcher.dispatch('init 100 100');
  dispatcher.dispatch('create rect r1 0 0 10 10');
  dispatcher.dispatch('stats');

  assert.deepEqual(dispatcher.dispatch('undo'), ['rect#r1 creation undone']);
  assert.equal(session.document.hasShape('r1'), false);
});

test('stats: 未初始化文档时报错，未加载插件时是未知命令', () => {
  assert.deepEqual(buildHarness().dispatcher.dispatch('stats'), [
    "error: no document. use 'init' or 'read' first",
  ]);
  assert.deepEqual(buildHarness({ stats: false }).dispatcher.dispatch('stats'), [
    'error: unknown command: stats',
  ]);
});

test('help: 已加载的命令插件出现在帮助里', () => {
  const { dispatcher } = buildHarness({ dirLister: new FakeLister([]) });
  const help = dispatcher.dispatch('help')[0] ?? '';
  assert.match(help, /stats/);
  assert.match(help, /dir/);

  const disabled = buildHarness({ stats: false }).dispatcher.dispatch('help')[0] ?? '';
  assert.doesNotMatch(disabled, /count leaf shapes and containers/);
});

test('dir: 目录在前、文件在后，各自按名称升序，包含隐藏项', () => {
  const lister = new FakeLister([
    { name: 'plugins', kind: 'directory' },
    { name: 'demo.svg', kind: 'file' },
    { name: 'Zeta', kind: 'directory' },
    { name: '.hidden', kind: 'file' },
    { name: 'docs', kind: 'directory' },
    { name: 'package.json', kind: 'file' },
  ]);
  const { dispatcher } = buildHarness({ dirLister: lister });

  assert.deepEqual(dispatcher.dispatch('dir'), [
    '[DIR]  Zeta',
    '[DIR]  docs',
    '[DIR]  plugins',
    '[FILE] .hidden',
    '[FILE] demo.svg',
    '[FILE] package.json',
  ]);
});

test('dir: 空目录、(空)读取失败与参数校验', () => {
  assert.deepEqual(buildHarness({ dirLister: new FakeLister([]) }).dispatcher.dispatch('dir'), [
    '(empty directory)',
  ]);
  assert.deepEqual(
    buildHarness({ dirLister: new FakeLister(new Error('denied')) }).dispatcher.dispatch('dir'),
    [`error: cannot read directory: ${process.cwd()}`],
  );
  assert.deepEqual(buildHarness({ dirLister: new FakeLister([]) }).dispatcher.dispatch('dir now'), [
    'error: usage: dir',
  ]);
});

test('dir: 不需要文档，也不改变文档与 undo 历史', () => {
  const { dispatcher, session } = buildHarness({ dirLister: new FakeLister([]) });
  assert.deepEqual(dispatcher.dispatch('dir'), ['(empty directory)']);

  dispatcher.dispatch('init 100 100');
  dispatcher.dispatch('create rect r1 0 0 10 10');
  dispatcher.dispatch('dir');
  assert.equal(session.document.hasShape('r1'), true);
  assert.deepEqual(dispatcher.dispatch('undo'), ['rect#r1 creation undone']);
});

test('dir: 未加载插件时是未知命令', () => {
  assert.deepEqual(buildHarness({ stats: false }).dispatcher.dispatch('dir'), [
    'error: unknown command: dir',
  ]);
});

test('dir: 真实文件系统适配器列出临时目录', () => {
  const directory = mkdtempSync(join(tmpdir(), 'svg-dir-'));
  const previous = process.cwd();
  try {
    mkdirSync(join(directory, 'b-dir'));
    mkdirSync(join(directory, 'a-dir'));
    writeFileSync(join(directory, 'z.svg'), '<svg/>');
    writeFileSync(join(directory, '.env'), '');

    const { dispatcher } = buildHarness({ dirLister: new NodeDirectoryLister() });
    process.chdir(directory);
    assert.deepEqual(dispatcher.dispatch('dir'), [
      '[DIR]  a-dir',
      '[DIR]  b-dir',
      '[FILE] .env',
      '[FILE] z.svg',
    ]);
  } finally {
    process.chdir(previous);
    rmSync(directory, { recursive: true, force: true });
  }
});
