import test from 'node:test';
import assert from 'node:assert/strict';

import { assembleRuntime } from '../../src/assembly/runtime.ts';
import { EditorSession } from '../../src/application/EditorSession.ts';
import { CommandDispatcher } from '../../src/presentation/CommandDispatcher.ts';
import type { DocumentReader, DocumentReadResult } from '../../src/application/ports/DocumentReader.ts';
import type { DocumentWriter } from '../../src/application/ports/DocumentWriter.ts';
import type { CanvasDocument } from '../../src/domain/CanvasDocument.ts';
import { CanvasDocument as Document } from '../../src/domain/CanvasDocument.ts';
import { Rect } from '../../src/domain/shapes/Rect.ts';

class FakeWriter implements DocumentWriter {
  path: string | null = null;
  document: CanvasDocument | null = null;

  write(document: CanvasDocument, path: string): void {
    this.document = document;
    this.path = path;
  }
}

class FakeReader implements DocumentReader {
  read(path: string): DocumentReadResult {
    const document = new Document(320, 200);
    document.setSourcePath(path);
    const rect = new Rect('from-file', 1, 2, 3, 4);
    document.root.append(rect);
    document.register(rect);
    return { document, warnings: ['warning: assigned id from-file'] };
  }
}

async function makeDispatcher(): Promise<{
  dispatcher: CommandDispatcher;
  writer: FakeWriter;
}> {
  const writer = new FakeWriter();
  const runtime = await assembleRuntime();
  const session = new EditorSession();
  const dispatcher = new CommandDispatcher(
    {
      session,
      reader: new FakeReader(),
      writer,
      shapes: runtime.shapes,
      commands: runtime.commands,
      decorators: runtime.decorators,
      attributeHandlers: runtime.context.attributes,
    },
    runtime.commands,
  );
  return { dispatcher, writer };
}

test('dispatcher: no document error for editing and display commands', async () => {
  const { dispatcher } = await makeDispatcher();
  assert.deepEqual(dispatcher.dispatch('tree'), [
    "error: no document. use 'init' or 'read' first",
  ]);
  assert.deepEqual(dispatcher.dispatch('create rect r1 0 0 10 10'), [
    "error: no document. use 'init' or 'read' first",
  ]);
  assert.deepEqual(dispatcher.dispatch('foo'), ['error: unknown command: foo']);
});

test('dispatcher: init/create/query/undo flow', async () => {
  const { dispatcher } = await makeDispatcher();

  assert.deepEqual(dispatcher.dispatch('init 400 200'), ['canvas 400x200 created']);
  assert.deepEqual(dispatcher.dispatch('create g node1'), ['g#node1 created']);
  assert.deepEqual(
    dispatcher.dispatch('create rect start 10 20 100 40 #4a90d9 in node1'),
    ['rect#start created in g#node1'],
  );
  assert.deepEqual(
    dispatcher.dispatch('create text label 30 45 "Hello world" in node1'),
    ['text#label created in g#node1'],
  );

  const tree = dispatcher.dispatch('tree').join('\n');
  assert.match(tree, /svg \(400x200\)/);
  assert.match(tree, /g#node1/);
  assert.match(tree, /rect#start/);
  assert.match(tree, /text#label/);

  const show = dispatcher.dispatch('show start').join('\n');
  assert.match(show, /rect#start  parent=g#node1/);
  assert.match(show, /x=10 y=20 width=100 height=40/);
  assert.match(show, /fill=#4a90d9/);

  assert.match(dispatcher.dispatch('show node1').join('\n'), /g#node1  parent=svg/);

  assert.deepEqual(dispatcher.dispatch('move start 5 5'), ['rect#start moved by (5,5)']);
  assert.deepEqual(dispatcher.dispatch('undo'), ['rect#start moved back by (-5,-5)']);
  assert.deepEqual(dispatcher.dispatch('redo'), ['rect#start moved by (5,5)']);

  assert.deepEqual(dispatcher.dispatch('scale start -1'), ['error: scale factor must be positive']);
});

test('dispatcher: validates ids, containers and unknown shape types', async () => {
  const { dispatcher } = await makeDispatcher();
  dispatcher.dispatch('init');

  assert.deepEqual(dispatcher.dispatch('create rect r1 0 0 10 10'), ['rect#r1 created']);
  assert.deepEqual(dispatcher.dispatch('create rect r1 0 0 10 10'), [
    'error: id already exists: r1',
  ]);
  assert.deepEqual(dispatcher.dispatch('create rect r2 0 0 10 10 in nope'), [
    'error: no such container: nope',
  ]);
  assert.deepEqual(dispatcher.dispatch('create rect r2 0 0 10 10 in r1'), [
    'error: not a container: r1',
  ]);
  assert.deepEqual(dispatcher.dispatch('create hexagon h1 0 0 10 10'), [
    'error: unknown shape type: hexagon (is the plugin loaded?)',
  ]);
  assert.deepEqual(dispatcher.dispatch('delete nope'), ['error: no such shape: nope']);
});

test('dispatcher: save uses writer and locks history until next edit', async () => {
  const { dispatcher, writer } = await makeDispatcher();
  dispatcher.dispatch('init 100 100');
  dispatcher.dispatch('create rect r1 0 0 10 10');

  assert.deepEqual(dispatcher.dispatch('save demo.svg'), ['saved to demo.svg (1 elements)']);
  assert.equal(writer.path, 'demo.svg');
  assert.deepEqual(dispatcher.dispatch('undo'), ['error: undo not allowed after io command']);

  dispatcher.dispatch('create rect r2 0 0 10 10');
  assert.deepEqual(dispatcher.dispatch('undo'), ['rect#r2 creation undone']);
});

test('dispatcher: read replaces the document and reports warnings', async () => {
  const { dispatcher, writer } = await makeDispatcher();
  const output = dispatcher.dispatch('read other.svg');
  assert.deepEqual(output, [
    'warning: assigned id from-file',
    'read other.svg (1 elements)',
  ]);
  assert.match(dispatcher.dispatch('tree').join('\n'), /rect#from-file/);

  assert.deepEqual(dispatcher.dispatch('save'), ['saved to other.svg (1 elements)']);
  assert.equal(writer.path, 'other.svg');
});
