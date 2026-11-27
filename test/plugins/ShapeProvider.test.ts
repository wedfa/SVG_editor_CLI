import test from 'node:test';
import assert from 'node:assert/strict';

import { assembleRuntime } from '../../src/assembly/runtime.ts';
import { assembleShapes } from '../../src/assembly/shapeAssembly.ts';
import { CommandDispatcher } from '../../src/presentation/CommandDispatcher.ts';
import { CanvasDocument } from '../../src/domain/CanvasDocument.ts';
import { EditorSession } from '../../src/application/EditorSession.ts';
import { Group } from '../../src/domain/Group.ts';
import { Rect } from '../../src/domain/shapes/Rect.ts';
import { SvgReader } from '../../src/infrastructure/svg/SvgReader.ts';
import { SvgWriter } from '../../src/infrastructure/svg/SvgWriter.ts';
import { BuiltinShapesPlugin } from '../../src/plugins/builtin/BuiltinShapesPlugin.ts';
import { BoxPlugin } from '../../src/plugins/box/BoxPlugin.ts';
import { PluginContext } from '../../src/kernel/PluginContext.ts';
import { ShapeRegistry } from '../../src/kernel/ShapeRegistry.ts';
import { SvgEditorError } from '../../src/shared/errors.ts';

function registryWith(...plugins: Array<{ activate(context: PluginContext): void }>): ShapeRegistry {
  const context = new PluginContext(new EditorSession());
  for (const plugin of plugins) plugin.activate(context);
  return context.shapes;
}

const builtinsOnly = (): ShapeRegistry => registryWith(new BuiltinShapesPlugin());
const withBox = (): ShapeRegistry => registryWith(new BuiltinShapesPlugin(), new BoxPlugin());

function expectError(fn: () => unknown): SvgEditorError {
  try {
    fn();
  } catch (error) {
    assert.ok(error instanceof SvgEditorError, 'expected an SvgEditorError');
    return error;
  }
  assert.fail('expected an error');
}

test('shapes: 默认装配包含六种内置图形与 box', async () => {
  assert.deepEqual([...(await assembleShapes()).types()], [
    'rect',
    'circle',
    'ellipse',
    'line',
    'text',
    'g',
    'box',
  ]);
  assert.deepEqual([...builtinsOnly().types()], ['rect', 'circle', 'ellipse', 'line', 'text', 'g']);
});

test('shapes: 未知类型按统一错误报告并提示插件', () => {
  const error = expectError(() => builtinsOnly().create('hexagon', 'h1', ['0', '0', '10', '10']));
  assert.equal(error.code, 'unknown-shape-type');
  assert.equal(error.message, 'unknown shape type: hexagon (is the plugin loaded?)');
});

test('shapes: 重复注册同名 provider 被拒绝', () => {
  const shapes = withBox();
  const duplicate = {
    type: 'box',
    xmlTag: 'g',
    container: true,
    create: () => new Rect('x', 0, 0, 1, 1),
    restore: () => new Rect('x', 0, 0, 1, 1),
  };
  const error = expectError(() => shapes.register(duplicate));
  assert.equal(error.code, 'duplicate-shape-provider');
  assert.match(error.message, /already registered: box/);
});

test('box: 创建得到容器与派生子部件 id', async () => {
  const shape = (await assembleShapes()).create('box', 'n1', ['120', '100', '160', '60', '处理数据']);
  assert.ok(shape instanceof Group);
  assert.equal(shape.type, 'g');
  assert.deepEqual(shape.children.map((child) => child.id), ['n1-rect', 'n1-label']);
  const [rectChild, labelChild] = shape.children;
  assert.ok(rectChild instanceof Rect);
  assert.equal(rectChild.type, 'rect');
  assert.ok(labelChild);
  assert.equal(labelChild.type, 'text');
  assert.equal(shape.pluginAttributes['data-kind'], 'box');
});

test('box: 序列化带 data-kind，装插件时读回为 box', async () => {
  const shapes = await assembleShapes();
  const document = new CanvasDocument(800, 600);
  const box = shapes.create('box', 'n1', ['120', '100', '160', '60', '处理数据']);
  document.root.append(box);
  document.register(box);

  const xml = new SvgWriter().serialize(document);
  assert.match(xml, /<g id="n1" data-kind="box">/);
  assert.match(xml, /<rect id="n1-rect"/);
  assert.match(xml, /<text id="n1-label"[^>]*>处理数据<\/text>/);

  const parsed = new SvgReader(shapes).parse(xml);
  const restored = parsed.document.getShape('n1');
  assert.ok(restored instanceof Group);
  assert.equal(restored.pluginAttributes['data-kind'], 'box');
  assert.deepEqual(restored.children.map((child) => child.id), ['n1-rect', 'n1-label']);
});

test('box: 未装插件时读回降级为普通 g', () => {
  const xml =
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">' +
    '<g id="n1" data-kind="box">' +
    '<rect id="n1-rect" x="0" y="0" width="10" height="10"/>' +
    '<text id="n1-label" x="5" y="5">旧</text>' +
    '</g></svg>';

  const parsed = new SvgReader(builtinsOnly()).parse(xml);
  const shape = parsed.document.getShape('n1');
  assert.ok(shape instanceof Group);
  assert.deepEqual(shape.pluginAttributes, {});
  assert.deepEqual(shape.children.map((child) => child.id), ['n1-rect', 'n1-label']);
});

test('box: 装了插件但子部件不完整时拒绝整份读入', () => {
  const xml =
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">' +
    '<g id="n1" data-kind="box">' +
    '<rect id="n1-rect" x="0" y="0" width="10" height="10"/>' +
    '</g></svg>';

  const error = expectError(() => new SvgReader(withBox()).parse(xml));
  assert.equal(error.code, 'invalid-box');
  assert.match(error.message, /expect exactly one rect and one text/);
});

test('box: 子部件 id 与文档冲突时整条命令失败且不留残余', async () => {
  const runtime = await assembleRuntime();
  const session = new EditorSession();
  const dispatcher = new CommandDispatcher(
    {
      session,
      reader: new SvgReader(runtime.shapes),
      writer: new SvgWriter(),
      shapes: runtime.shapes,
      commands: runtime.commands,
      decorators: runtime.decorators,
      attributeHandlers: runtime.context.attributes,
    },
    runtime.commands,
  );

  dispatcher.dispatch('init 400 300');
  dispatcher.dispatch('create rect n1-rect 0 0 10 10');
  const output = dispatcher.dispatch('create box n1 10 10 80 40 "标签"');

  assert.deepEqual(output, ['error: id already exists: n1-rect']);
  assert.equal(session.document.hasShape('n1'), false);
  assert.equal(session.document.hasShape('n1-label'), false);
  assert.match(dispatcher.dispatch('tree').join('\n'), /rect#n1-rect/);
});
