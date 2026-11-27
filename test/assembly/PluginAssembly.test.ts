import test from 'node:test';
import assert from 'node:assert/strict';

import { assembleRuntime } from '../../src/assembly/runtime.ts';

test('装配：配置装配同时装入形状与命令插件', async () => {
  const runtime = await assembleRuntime();

  assert.deepEqual([...runtime.shapes.types()], [
    'rect',
    'circle',
    'ellipse',
    'line',
    'text',
    'g',
    'box',
  ]);
  assert.equal(runtime.commands.has('stats'), true);
  assert.equal(runtime.commands.has('dir'), true);

  const help = runtime.commands.helpText();
  assert.match(help, /stats/);
  assert.match(help, /dir/);

  assert.deepEqual([...runtime.decorators.names()], ['box-type-label', 'modified-star']);
  assert.deepEqual([...runtime.context.attributes.names()], ['box-attributes']);
});
