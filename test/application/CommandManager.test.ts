import test from 'node:test';
import assert from 'node:assert/strict';

import { CanvasDocument } from '../../src/domain/CanvasDocument.ts';
import { Rect } from '../../src/domain/shapes/Rect.ts';
import { CommandManager } from '../../src/application/CommandManager.ts';
import { CreateShapeCommand } from '../../src/application/commands/CreateShapeCommand.ts';
import { DeleteShapeCommand } from '../../src/application/commands/DeleteShapeCommand.ts';
import { MoveShapeCommand } from '../../src/application/commands/MoveShapeCommand.ts';
import type { DocumentCommand } from '../../src/application/Command.ts';

function setup(): {
  document: CanvasDocument;
  rect: Rect;
  history: CommandManager;
  create: CreateShapeCommand;
} {
  const document = new CanvasDocument(800, 600);
  const rect = new Rect('r1', 10, 20, 100, 50);
  const history = new CommandManager();
  const create = new CreateShapeCommand(document, rect, document.root);
  return { document, rect, history, create };
}

test('Command: create, undo and redo restore the document and z-order', () => {
  const { document, rect, history, create } = setup();

  history.execute(create);
  assert.equal(document.getShape('r1'), rect);
  assert.equal(document.root.children.length, 1);

  history.undo();
  assert.equal(document.hasShape('r1'), false);
  assert.equal(document.root.children.length, 0);

  history.redo();
  assert.equal(document.getShape('r1'), rect);
  assert.equal(document.root.children.length, 1);
});

test('Command: move is an undoable edit on a Composite subtree', () => {
  const { document, rect, history, create } = setup();
  history.execute(create);

  history.execute(new MoveShapeCommand(rect, 7, -3));
  assert.equal(rect.x, 17);
  assert.equal(rect.y, 17);

  history.undo();
  assert.equal(rect.x, 10);
  assert.equal(rect.y, 20);

  history.redo();
  assert.equal(rect.x, 17);
  assert.equal(rect.y, 17);
});

test('Command: delete restores the shape into its previous parent', () => {
  const { document, rect, history, create } = setup();
  history.execute(create);

  history.execute(new DeleteShapeCommand(document, rect));
  assert.equal(document.hasShape('r1'), false);
  assert.equal(rect.parent, null);

  history.undo();
  assert.equal(document.hasShape('r1'), true);
  assert.equal(rect.parent, document.root);
  assert.equal(document.root.children[0], rect);
});

test('Command: io commands lock history until the next edit', () => {
  const { document, rect, history, create } = setup();
  history.execute(create);

  const ioCommand: DocumentCommand = {
    kind: 'io',
    name: 'init',
    execute: () => ({ message: 'canvas 800x600 created' }),
  };

  history.execute(ioCommand);
  assert.equal(history.canUndo, false);
  assert.equal(history.canRedo, false);
  assert.throws(() => history.undo(), /undo not allowed after io command/);

  history.execute(new MoveShapeCommand(rect, 1, 1));
  assert.equal(history.historyLocked, false);
  assert.equal(history.canUndo, true);
  assert.equal(document.getShape('r1'), rect);
});
