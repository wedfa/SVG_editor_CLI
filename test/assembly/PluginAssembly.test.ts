import test from 'node:test';
import assert from 'node:assert/strict';

import { EditorSession } from '../../src/application/EditorSession.ts';
import { assembleRuntime } from '../../src/assembly/runtime.ts';

const FULL_SHAPES = ['rect', 'circle', 'ellipse', 'line', 'text', 'g', 'box'];

test('装配：默认代码装配装入全部插件', async () => {
  const runtime = await assembleRuntime(new EditorSession());

  assert.deepEqual([...runtime.shapes.types()], FULL_SHAPES);
  assert.equal(runtime.commands.has('stats'), true);
  assert.equal(runtime.commands.has('dir'), true);
  assert.deepEqual([...runtime.decorators.names()], ['box-type-label', 'modified-star']);
  assert.deepEqual([...runtime.context.attributes.names()], ['box-attributes']);
});

test('装配：--builtins-only 与 Phase 1 能力一致', async () => {
  const runtime = await assembleRuntime(new EditorSession(), {
    mode: 'code',
    optionalPlugins: false,
  });

  assert.deepEqual([...runtime.shapes.types()], ['rect', 'circle', 'ellipse', 'line', 'text', 'g']);
  assert.equal(runtime.commands.has('stats'), false);
  assert.equal(runtime.commands.has('dir'), false);
  assert.deepEqual([...runtime.decorators.names()], []);
  assert.deepEqual([...runtime.context.attributes.names()], []);
  const help = runtime.commands.helpText();
  assert.doesNotMatch(help, /stats/);
});

test('装配：配置装配与代码装配装入同一插件集合', async () => {
  const code = await assembleRuntime(new EditorSession());
  const config = await assembleRuntime(new EditorSession(), { mode: 'config' });

  assert.deepEqual([...config.shapes.types()], [...code.shapes.types()]);
  assert.deepEqual([...config.commands.names()].sort(), [...code.commands.names()].sort());
  assert.deepEqual([...config.decorators.names()], [...code.decorators.names()]);
  assert.deepEqual([...config.context.attributes.names()], [...code.context.attributes.names()]);
});
