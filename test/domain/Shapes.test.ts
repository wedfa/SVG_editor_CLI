import test from 'node:test';
import assert from 'node:assert/strict';

import { Circle } from '../../src/domain/shapes/Circle.ts';
import { Ellipse } from '../../src/domain/shapes/Ellipse.ts';
import { Line } from '../../src/domain/shapes/Line.ts';
import { Rect } from '../../src/domain/shapes/Rect.ts';
import { Text } from '../../src/domain/shapes/Text.ts';

test('built-in leaf types share move/scale semantics', () => {
  const ellipse = new Ellipse('e1', 0, 0, 10, 20);
  ellipse.move(5, 5);
  ellipse.scale(2);
  assert.deepEqual(ellipse.geometry, { cx: 10, cy: 10, rx: 20, ry: 40 });

  const line = new Line('l1', 0, 0, 10, 10);
  line.move(5, 5);
  line.scale(0.5);
  assert.deepEqual(line.geometry, { x1: 2.5, y1: 2.5, x2: 7.5, y2: 7.5 });

  const text = new Text('t1', 10, 20, 'Hello');
  text.move(5, 5);
  text.scale(2);
  text.setAttribute('text', 'Hi');
  assert.deepEqual(text.geometry, { x: 30, y: 50, text: 'Hi' });

  const rect = new Rect('r1', 0, 0, 4, 6);
  const circle = new Circle('c1', 1, 2, 3);
  assert.equal(rect.type, 'rect');
  assert.equal(circle.type, 'circle');
});
