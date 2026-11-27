import test from 'node:test';
import assert from 'node:assert/strict';

import { CanvasDocument } from '../../src/domain/CanvasDocument.ts';
import { Group } from '../../src/domain/Group.ts';
import { Rect } from '../../src/domain/shapes/Rect.ts';
import { CommandManager } from '../../src/application/CommandManager.ts';
import { AttributeHandlerRegistry } from '../../src/kernel/AttributeHandlerRegistry.ts';
import { CreateShapeCommand } from '../../src/application/commands/CreateShapeCommand.ts';
import { GroupShapesCommand } from '../../src/application/commands/GroupShapesCommand.ts';
import { UngroupCommand } from '../../src/application/commands/UngroupCommand.ts';
import { AddToGroupCommand } from '../../src/application/commands/AddToGroupCommand.ts';
import { ScaleShapeCommand } from '../../src/application/commands/ScaleShapeCommand.ts';
import { SetAttributeCommand } from '../../src/application/commands/SetAttributeCommand.ts';
import { ReorderShapeCommand } from '../../src/application/commands/ReorderShapeCommand.ts';

function createRect(
  document: CanvasDocument,
  history: CommandManager,
  id: string,
  x = 0,
): Rect {
  const rect = new Rect(id, x, 0, 10, 10);
  history.execute(new CreateShapeCommand(document, rect, document.root));
  return rect;
}

test('scale: restores exact geometry and styles via snapshot', () => {
  const document = new CanvasDocument();
  const history = new CommandManager();
  const rect = createRect(document, history, 'r1', 10);
  rect.setAttribute('fill', 'red');

  history.execute(new ScaleShapeCommand(rect, 2));
  assert.equal(rect.x, 20);
  assert.equal(rect.width, 20);

  history.undo();
  assert.equal(rect.x, 10);
  assert.equal(rect.width, 10);
  assert.equal(rect.getStyle('fill'), 'red');
});

test('set: undo removes a style that did not exist before', () => {
  const document = new CanvasDocument();
  const history = new CommandManager();
  const rect = createRect(document, history, 'r1');

  history.execute(new SetAttributeCommand(rect, 'fill', '#fff', new AttributeHandlerRegistry()));
  assert.equal(rect.getStyle('fill'), '#fff');

  history.undo();
  assert.equal(rect.getStyle('fill'), undefined);
});

test('group: undo restores sibling order and redo recreates the group', () => {
  const document = new CanvasDocument();
  const history = new CommandManager();
  createRect(document, history, 'a', 0);
  createRect(document, history, 'b', 20);
  createRect(document, history, 'c', 40);

  history.execute(new GroupShapesCommand(document, 'g1', ['a', 'c']));
  assert.equal(document.getShape('g1') instanceof Group, true);
  assert.equal(document.root.children.length, 2);

  history.undo();
  assert.deepEqual(
    document.root.children.map((shape) => shape.id),
    ['a', 'b', 'c'],
  );
  assert.equal(document.hasShape('g1'), false);

  history.redo();
  assert.equal(document.getShape('g1') instanceof Group, true);
  assert.deepEqual(
    (document.getShape('g1') as Group).children.map((shape) => shape.id),
    ['a', 'c'],
  );
});

test('group: rejects a container together with its descendant', () => {
  const document = new CanvasDocument();
  const history = new CommandManager();
  const group = new Group('outer');
  document.root.append(group);
  document.register(group);
  createRect(document, history, 'child');
  group.append(document.getShape('child'));

  assert.throws(
    () => history.execute(new GroupShapesCommand(document, 'next', ['outer', 'child'])),
    /cannot group a container into its own descendant: outer/,
  );
});

test('ungroup: promotes children in place and can regroup on undo', () => {
  const document = new CanvasDocument();
  const history = new CommandManager();
  const outer = new Group('outer');
  history.execute(new CreateShapeCommand(document, outer, document.root));
  const container = new Group('inner');
  history.execute(new CreateShapeCommand(document, container, outer));
  const childA = createRect(document, history, 'a');
  const childB = createRect(document, history, 'b');
  container.append(childA);
  container.append(childB);

  history.execute(new UngroupCommand(document, container));
  assert.equal(container.parent, null);
  assert.equal(childA.parent, outer);
  assert.deepEqual(outer.children.map((shape) => shape.id), ['a', 'b']);

  history.undo();
  assert.equal(document.getShape('inner'), container);
  assert.equal(childA.parent, container);
  assert.equal(childB.parent, container);

  history.redo();
  assert.equal(container.parent, null);
  assert.equal(childA.parent, outer);
  assert.deepEqual(outer.children.map((shape) => shape.id), ['a', 'b']);
});

test('ungroup: rejects a top-level group', () => {
  const document = new CanvasDocument();
  const history = new CommandManager();
  createRect(document, history, 'a');
  history.execute(new GroupShapesCommand(document, 'top', ['a']));
  const top = document.getShape('top') as Group;

  assert.throws(
    () => history.execute(new UngroupCommand(document, top)),
    /cannot ungroup top-level container: top/,
  );
});

test('addto and reorder: structural undo restores parent and z-order', () => {
  const document = new CanvasDocument();
  const history = new CommandManager();
  const a = createRect(document, history, 'a');
  const b = createRect(document, history, 'b');
  const c = createRect(document, history, 'c');
  const group = new Group('g');
  history.execute(new CreateShapeCommand(document, group, document.root));

  history.execute(new AddToGroupCommand(group, b));
  assert.equal(b.parent, group);

  history.undo();
  assert.equal(b.parent, document.root);
  assert.deepEqual(document.root.children.map((shape) => shape.id), ['a', 'b', 'c', 'g']);

  history.execute(new ReorderShapeCommand(c, 'back'));
  assert.deepEqual(document.root.children.map((shape) => shape.id), ['c', 'a', 'b', 'g']);
  history.undo();
  assert.deepEqual(document.root.children.map((shape) => shape.id), ['a', 'b', 'c', 'g']);
});
