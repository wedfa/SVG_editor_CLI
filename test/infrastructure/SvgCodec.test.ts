import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { assembleShapes } from '../../src/assembly/shapeAssembly.ts';
import { SvgReader } from '../../src/infrastructure/svg/SvgReader.ts';
import { SvgWriter } from '../../src/infrastructure/svg/SvgWriter.ts';
import { CanvasDocument } from '../../src/domain/CanvasDocument.ts';
import { Group } from '../../src/domain/Group.ts';
import { Text } from '../../src/domain/shapes/Text.ts';
import { countDocumentShapes } from '../../src/shared/shapeTree.ts';

const fixture = fileURLToPath(new URL('../fixtures/import.svg', import.meta.url));

test('reader: imports SVG, auto-assigns ids and preserves order', async () => {
  const result = new SvgReader(await assembleShapes()).read(fixture);
  const { document, warnings } = result;

  assert.equal(document.width, 400);
  assert.equal(document.height, 300);
  assert.deepEqual(warnings, ['warning: assigned id rect1 to unnamed <rect>']);
  assert.equal(countDocumentShapes(document.root), 7);
  assert.equal(document.getShape('rect1')?.type, 'rect');
  assert.equal(document.getShape('t1')?.type, 'text');
  assert.equal(document.getShape('g1') instanceof Group, true);

  const group = document.getShape('g1') as Group;
  assert.deepEqual(group.children.map((shape) => shape.id), ['r2', 'c2']);
  assert.deepEqual(
    document.root.children.map((shape) => shape.id),
    ['rect1', 't1', 'c1', 'g1', 'e1'],
  );
});

test('writer: serializes and re-reads the document', async () => {
  const reader = new SvgReader(await assembleShapes());
  const writer = new SvgWriter();
  const source = reader.read(fixture);
  const xml = writer.serialize(source.document);

  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="400" height="300"/);
  assert.match(xml, /<g id="g1">/);
  assert.match(xml, /<rect id="r2" x="0" y="0" width="10" height="10"\/>/);

  const roundTrip = reader.parse(xml);
  assert.equal(roundTrip.warnings.length, 0);
  assert.equal(countDocumentShapes(roundTrip.document.root), 7);
  assert.deepEqual(
    roundTrip.document.root.children.map((shape) => shape.id),
    source.document.root.children.map((shape) => shape.id),
  );
});

test('writer: escapes text content and attributes', async () => {
  const reader = new SvgReader(await assembleShapes());
  const writer = new SvgWriter();

  const document = new CanvasDocument(200, 100);
  const text = new Text('t1', 10, 20, 'a < b & "c"');
  text.setAttribute('fill', '#fff');
  document.root.append(text);
  document.register(text);

  const xml = writer.serialize(document);
  assert.match(xml, /<text id="t1" x="10" y="20" fill="#fff">a &lt; b &amp; "c"<\/text>/);

  const parsed = reader.parse(xml);
  const roundTripped = parsed.document.getShape('t1') as Text;
  assert.equal(roundTripped.content, 'a < b & "c"');
});

test('reader: uses viewBox as fallback and avoids auto-id collisions', async () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 150">
  <rect/>
  <rect id="rect1" x="1" y="2" width="3" height="4"/>
</svg>`;

  const result = new SvgReader(await assembleShapes()).parse(xml);
  assert.equal(result.document.width, 300);
  assert.equal(result.document.height, 150);
  assert.deepEqual(result.warnings, ['warning: assigned id rect2 to unnamed <rect>']);
  assert.deepEqual(
    result.document.root.children.map((shape) => shape.id),
    ['rect2', 'rect1'],
  );
});
