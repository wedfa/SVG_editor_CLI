import test from 'node:test';
import assert from 'node:assert/strict';

import { Group } from '../../src/domain/Group.ts';
import { Circle } from '../../src/domain/shapes/Circle.ts';
import { Rect } from '../../src/domain/shapes/Rect.ts';

test('Composite: move/scale applied to a group reaches nested leaves', () => {
  const root = new Group('root');
  const start = new Rect('start', 10, 20, 100, 50);
  const inner = new Group('inner');
  const dot = new Circle('dot', 5, 5, 5);

  inner.append(dot);
  root.append(start);
  root.append(inner);

  root.move(10, 20);
  assert.equal(start.x, 20);
  assert.equal(start.y, 40);
  assert.equal(dot.cx, 15);
  assert.equal(dot.cy, 25);

  root.scale(2);
  assert.equal(start.x, 40);
  assert.equal(start.width, 200);
  assert.equal(dot.cx, 30);
  assert.equal(dot.r, 10);
});

test('Composite: append reparents and rejects a cycle', () => {
  const outer = new Group('outer');
  const inner = new Group('inner');
  const rect = new Rect('rect', 0, 0, 10, 10);

  outer.append(inner);
  inner.append(rect);
  assert.equal(rect.parent, inner);

  outer.append(rect);
  assert.equal(rect.parent, outer);
  assert.equal(inner.children.length, 0);

  assert.throws(() => inner.append(outer), /own descendant/);
});

test('Component contract: styles are shared while geometry is polymorphic', () => {
  const rect = new Rect('r1', 0, 0, 10, 10);
  rect.setAttribute('fill', '#fff');
  rect.setAttribute('x', 42);

  assert.equal(rect.getStyle('fill'), '#fff');
  assert.equal(rect.geometry.x, 42);
  assert.equal(rect.attributes.fill, '#fff');
  assert.throws(() => rect.setAttribute('bogus', 1), /unknown attribute: bogus/);
});
