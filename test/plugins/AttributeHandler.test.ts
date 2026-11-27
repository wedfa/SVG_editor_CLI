import test from 'node:test';
import assert from 'node:assert/strict';

import { EditorSession } from '../../src/application/EditorSession.ts';
import { CommandDispatcher } from '../../src/presentation/CommandDispatcher.ts';
import { PluginContext } from '../../src/kernel/PluginContext.ts';
import { SvgReader } from '../../src/infrastructure/svg/SvgReader.ts';
import { BuiltinCommandsPlugin } from '../../src/plugins/commands-builtin/BuiltinCommandsPlugin.ts';
import { BuiltinShapesPlugin } from '../../src/plugins/builtin/BuiltinShapesPlugin.ts';
import { BoxPlugin } from '../../src/plugins/box/BoxPlugin.ts';
import { BoxAttributePlugin } from '../../src/plugins/box-attributes/BoxAttributePlugin.ts';
import { Group } from '../../src/domain/Group.ts';
import type { AttributeHandler } from '../../src/kernel/extensions/AttributeHandler.ts';

class NullWriter {
  write(): void {}
}

function harness(options: { attributes?: boolean } = {}) {
  const session = new EditorSession();
  const context = new PluginContext(session);
  new BuiltinShapesPlugin().activate(context);
  new BoxPlugin().activate(context);
  new BuiltinCommandsPlugin().activate(context);
  if (options.attributes !== false) {
    new BoxAttributePlugin().activate(context);
  }

  const dispatcher = new CommandDispatcher(
    {
      session,
      reader: new SvgReader(context.shapes),
      writer: new NullWriter(),
      shapes: context.shapes,
      commands: context.commands,
      decorators: context.decorators,
      attributeHandlers: context.attributes,
    },
    context.commands,
  );
  return { dispatcher, session, context };
}

function createBox(dispatcher: CommandDispatcher): void {
  dispatcher.dispatch('init 400 200');
  dispatcher.dispatch('create box n1 10 10 80 40 "开始"');
}

test('set: box 的 fill 传播到内部矩形，且一次 undo/redo 整体生效', () => {
  const { dispatcher } = harness();
  createBox(dispatcher);

  assert.deepEqual(dispatcher.dispatch('set n1 fill #f5a623'), ['g#n1 updated: fill=#f5a623']);
  let tree = dispatcher.dispatch('tree').join('\n');
  assert.match(tree, /rect#n1-rect[^\n]*fill=#f5a623/);
  assert.doesNotMatch(tree, /g#n1[^\n]*fill=/);

  dispatcher.dispatch('undo');
  tree = dispatcher.dispatch('tree').join('\n');
  assert.doesNotMatch(tree, /fill=#f5a623/);

  dispatcher.dispatch('redo');
  tree = dispatcher.dispatch('tree').join('\n');
  assert.match(tree, /rect#n1-rect[^\n]*fill=#f5a623/);
});

test('set: box 的 label 改写内部文本，undo/redo 各自一个单元', () => {
  const { dispatcher } = harness();
  createBox(dispatcher);

  assert.deepEqual(dispatcher.dispatch('set n1 label "处理数据 v2"'), [
    'g#n1 updated: label=处理数据 v2',
  ]);
  assert.match(dispatcher.dispatch('tree').join('\n'), /text#n1-label[^\n]*"处理数据 v2"/);

  dispatcher.dispatch('undo');
  assert.match(dispatcher.dispatch('tree').join('\n'), /text#n1-label[^\n]*"开始"/);

  dispatcher.dispatch('redo');
  assert.match(dispatcher.dispatch('tree').join('\n'), /text#n1-label[^\n]*"处理数据 v2"/);
});

test('set: 无处理器时仍按 Phase 1 白名单修改，未定义属性报错', () => {
  const { dispatcher } = harness();
  dispatcher.dispatch('init 400 200');
  dispatcher.dispatch('create rect r1 0 0 10 10');

  assert.deepEqual(dispatcher.dispatch('set r1 fill red'), ['rect#r1 updated: fill=red']);
  assert.match(dispatcher.dispatch('tree').join('\n'), /rect#r1[^\n]*fill=red/);

  assert.deepEqual(dispatcher.dispatch('set r1 width 20'), ['rect#r1 updated: width=20']);
  assert.deepEqual(dispatcher.dispatch('set r1 label x'), ['error: unknown attribute: label']);
});

test('set: 未装 box 属性插件时不传播（默认白名单语义）', () => {
  const { dispatcher } = harness({ attributes: false });
  createBox(dispatcher);

  assert.deepEqual(dispatcher.dispatch('set n1 fill red'), ['g#n1 updated: fill=red']);
  const tree = dispatcher.dispatch('tree').join('\n');
  assert.match(tree, /g#n1[^\n]*fill=red/);
  assert.doesNotMatch(tree, /rect#n1-rect[^\n]*fill=/);

  assert.deepEqual(dispatcher.dispatch('set n1 label x'), ['error: unknown attribute: label']);
});

test('set: 多个处理器同时命中时拒绝执行，文档不变', () => {
  const { dispatcher, context } = harness();
  const extra: AttributeHandler = {
    name: 'extra-fill',
    handles: (shape, attr) => shape.pluginAttributes['data-kind'] === 'box' && attr === 'fill',
    apply: () => {},
  };
  context.attributes.register(extra);
  createBox(dispatcher);

  const output = dispatcher.dispatch('set n1 fill red');
  assert.equal(output.length, 1);
  assert.match(output[0] ?? '', /^error: multiple handlers for attribute: fill \(box-attributes, extra-fill\)$/);
  assert.doesNotMatch(dispatcher.dispatch('tree').join('\n'), /fill=red/);
});

test('set: 处理器修改多个子部件时仍是一个 undo 单元', () => {
  const { dispatcher, context } = harness();
  const theme: AttributeHandler = {
    name: 'box-theme',
    handles: (shape, attr) => shape.pluginAttributes['data-kind'] === 'box' && attr === 'theme',
    apply: (shape, _attr, value) => {
      assert.ok(shape instanceof Group);
      const rect = shape.children.find((child) => child.id === 'n1-rect');
      const text = shape.children.find((child) => child.id === 'n1-label');
      assert.ok(rect);
      assert.ok(text);
      rect.setAttribute('fill', value);
      text.setAttribute('text', value);
    },
  };
  context.attributes.register(theme);
  createBox(dispatcher);

  dispatcher.dispatch('set n1 theme dark');
  let tree = dispatcher.dispatch('tree').join('\n');
  assert.match(tree, /rect#n1-rect[^\n]*fill=dark/);
  assert.match(tree, /text#n1-label[^\n]*"dark"/);

  dispatcher.dispatch('undo');
  tree = dispatcher.dispatch('tree').join('\n');
  assert.doesNotMatch(tree, /fill=dark/);
  assert.match(tree, /text#n1-label[^\n]*"开始"/);

  dispatcher.dispatch('redo');
  tree = dispatcher.dispatch('tree').join('\n');
  assert.match(tree, /rect#n1-rect[^\n]*fill=dark/);
  assert.match(tree, /text#n1-label[^\n]*"dark"/);
});

test('set: 处理器部分修改后抛错时回滚，undo 历史保持不变', () => {
  const { dispatcher, context } = harness();
  const failing: AttributeHandler = {
    name: 'box-stroke',
    handles: (shape, attr) => shape.pluginAttributes['data-kind'] === 'box' && attr === 'stroke',
    apply: (shape) => {
      assert.ok(shape instanceof Group);
      const rect = shape.children.find((child) => child.id === 'n1-rect');
      assert.ok(rect);
      rect.setAttribute('fill', '#bad');
      throw new Error('boom');
    },
  };
  context.attributes.register(failing);
  createBox(dispatcher);
  const before = dispatcher.dispatch('tree').join('\n');

  assert.deepEqual(dispatcher.dispatch('set n1 stroke red'), ['error: boom']);
  assert.equal(dispatcher.dispatch('tree').join('\n'), before);

  assert.deepEqual(dispatcher.dispatch('undo'), ['g#n1 creation undone']);
});
