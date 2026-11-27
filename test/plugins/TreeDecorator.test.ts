import test from 'node:test';
import assert from 'node:assert/strict';

import { EditorSession } from '../../src/application/EditorSession.ts';
import { CommandDispatcher } from '../../src/presentation/CommandDispatcher.ts';
import { PluginContext } from '../../src/kernel/PluginContext.ts';
import { SvgReader } from '../../src/infrastructure/svg/SvgReader.ts';
import { BuiltinCommandsPlugin } from '../../src/plugins/commands-builtin/BuiltinCommandsPlugin.ts';
import { BuiltinShapesPlugin } from '../../src/plugins/builtin/BuiltinShapesPlugin.ts';
import { BoxPlugin } from '../../src/plugins/box/BoxPlugin.ts';
import { TreeStarPlugin } from '../../src/plugins/tree-star/TreeStarPlugin.ts';
import type { CanvasDocument } from '../../src/domain/CanvasDocument.ts';
import type { DocumentWriter } from '../../src/application/ports/DocumentWriter.ts';

class FakeWriter implements DocumentWriter {
  write(_document: CanvasDocument, _path: string): void {}
}

function harness(options: { star?: boolean; box?: boolean } = {}) {
  const session = new EditorSession();
  const context = new PluginContext(session);
  new BuiltinShapesPlugin().activate(context);
  if (options.box !== false) {
    new BoxPlugin().activate(context);
  }
  new BuiltinCommandsPlugin().activate(context);
  if (options.star !== false) {
    new TreeStarPlugin().activate(context);
  }

  const reader = new SvgReader(context.shapes);
  const dispatcher = new CommandDispatcher(
    {
      session,
      reader,
      writer: new FakeWriter(),
      shapes: context.shapes,
      commands: context.commands,
      decorators: context.decorators,
      attributeHandlers: context.attributes,
    },
    context.commands,
  );
  return { dispatcher, session, context };
}

test('tree: 没有标签时与 Phase 1 输出逐字节一致', () => {
  const { dispatcher } = harness({ star: false, box: false });
  dispatcher.dispatch('init 400 200');
  dispatcher.dispatch('create g node1');
  dispatcher.dispatch('create rect start 10 20 100 40 #4a90d9 in node1');

  assert.deepEqual(dispatcher.dispatch('tree'), [
    'svg (400x200)\n└── g#node1\n    └── rect#start  x=10 y=20 w=100 h=40 fill=#4a90d9',
  ]);
});

test('modified-star: 编辑 → 保存 → 再编辑 → undo 回到保存点', () => {
  const { dispatcher } = harness({ box: false });

  dispatcher.dispatch('init 400 200');
  assert.deepEqual(dispatcher.dispatch('tree'), ['svg (400x200)']);

  dispatcher.dispatch('create rect r1 0 0 10 10');
  const dirty = dispatcher.dispatch('tree').join('\n');
  assert.match(dirty, /^svg \(400x200\) \*$/m);
  assert.match(dirty, /└── rect#r1  x=0 y=0 w=10 h=10 \*$/m);

  assert.deepEqual(dispatcher.dispatch('save demo.svg'), ['saved to demo.svg (1 elements)']);
  const clean = dispatcher.dispatch('tree').join('\n');
  assert.doesNotMatch(clean, /\*/);

  dispatcher.dispatch('move r1 5 5');
  assert.match(dispatcher.dispatch('tree').join('\n'), /rect#r1  x=5 y=5 w=10 h=10 \*$/m);

  dispatcher.dispatch('undo');
  assert.doesNotMatch(dispatcher.dispatch('tree').join('\n'), /\*/);

  dispatcher.dispatch('redo');
  assert.match(dispatcher.dispatch('tree').join('\n'), /rect#r1  x=5 y=5 w=10 h=10 \*$/m);
});

test('modified-star: 新建节点立即标记，且不向普通容器祖先传播', () => {
  const { dispatcher } = harness({ box: false });
  dispatcher.dispatch('init 400 200');
  dispatcher.dispatch('create g flow');
  dispatcher.dispatch('save flow.svg');

  dispatcher.dispatch('create rect r1 10 10 20 20 in flow');
  const tree = dispatcher.dispatch('tree').join('\n');
  assert.match(tree, /^svg \(400x200\) \*$/m);
  assert.match(tree, /└── g#flow$/m);
  assert.match(tree, /└── rect#r1  x=10 y=10 w=20 h=20 \*$/m);
});

test('(box): 只在 box 容器行追加类型标签', () => {
  const { dispatcher } = harness();
  dispatcher.dispatch('init 400 200');
  dispatcher.dispatch('create box n1 20 20 80 40 "标签"');
  const tree = dispatcher.dispatch('tree').join('\n');

  assert.match(tree, /└── g#n1 \(box\) \*$/m);
  assert.match(tree, /rect#n1-rect/);
  assert.doesNotMatch(tree, /rect#n1-rect[^\n]*\(box\)/);
});

test('modified-star: 状态按装饰器实例隔离', () => {
  const clean = harness({ box: false });
  clean.dispatcher.dispatch('init 100 100');
  clean.dispatcher.dispatch('create rect r1 0 0 5 5');
  clean.dispatcher.dispatch('save clean.svg');

  const dirty = harness({ box: false });
  dirty.dispatcher.dispatch('init 100 100');
  dirty.dispatcher.dispatch('create rect r1 0 0 5 5');

  assert.doesNotMatch(clean.dispatcher.dispatch('tree').join('\n'), /\*/);
  assert.match(dirty.dispatcher.dispatch('tree').join('\n'), /rect#r1  x=0 y=0 w=5 h=5 \*$/m);
});
