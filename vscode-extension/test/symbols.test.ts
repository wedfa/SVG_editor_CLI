import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { buildSymbols } from '../src/core/outlineSymbols';
import { parseSvgOutline } from '../src/core/svgOutline';

function positionAtFactory(text: string) {
  return (offset: number) => {
    const clamped = Math.min(Math.max(offset, 0), text.length);
    let line = 0;
    let lineStart = 0;
    for (let index = 0; index < clamped; index += 1) {
      if (text[index] === '\n') {
        line += 1;
        lineStart = index + 1;
      }
    }
    return { line, character: clamped - lineStart };
  };
}

function symbolsFor(text: string) {
  return buildSymbols(parseSvgOutline(text), { positionAt: positionAtFactory(text) });
}

const SOURCE = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">',
  '  <g id="flow">',
  '    <rect id="start" x="20" y="20" width="120" height="60"/>',
  '    <g id="nested">',
  '      <text x="30" y="50">Hello &amp; SVG</text>',
  '    </g>',
  '  </g>',
  '</svg>',
  '',
].join('\n');

test('大纲节点保留嵌套层级与展示名', () => {
  const roots = symbolsFor(SOURCE);
  assert.equal(roots.length, 1);
  const svg = roots[0];
  assert.ok(svg);
  assert.equal(svg.name, 'svg');
  const flow = svg.children[0];
  assert.ok(flow);
  assert.equal(flow.name, 'g#flow');
  assert.deepEqual(
    flow.children.map((child) => child.name),
    ['rect#start', 'g#nested'],
  );
  const nested = flow.children[1];
  assert.ok(nested);
  assert.equal(nested.children[0]?.name, 'text');
});

test('点击 rect#start 的选区落在第 3 行的标签名上', () => {
  const roots = symbolsFor(SOURCE);
  const rect = roots[0]?.children[0]?.children[0];
  assert.ok(rect);
  assert.deepEqual(rect.selectionRange.start, { line: 2, character: 5 });
  assert.deepEqual(rect.selectionRange.end, { line: 2, character: 9 });
  assert.deepEqual(rect.range.start, { line: 2, character: 4 });
  assert.equal(rect.range.end.line, 2);
});

test('编辑后重新计算即可得到新的大纲（不缓存旧结果）', () => {
  const before = symbolsFor(SOURCE);
  const beforeFlow = before[0]?.children[0];
  assert.ok(beforeFlow);
  assert.equal(beforeFlow.name, 'g#flow');

  const edited = SOURCE.replace('g id="flow"', 'g id="renamed"').replace(
    '    <g id="nested">',
    '    <circle id="dot" cx="1" cy="2" r="3"/>\n    <g id="nested">',
  );
  const after = symbolsFor(edited);
  const afterFlow = after[0]?.children[0];
  assert.ok(afterFlow);
  assert.equal(afterFlow.name, 'g#renamed');
  assert.deepEqual(
    afterFlow.children.map((child) => child.name),
    ['rect#start', 'circle#dot', 'g#nested'],
  );
  const dot = afterFlow.children[1];
  assert.ok(dot);
  assert.equal(dot.range.start.line, 3);
  assert.equal(dot.name, 'circle#dot');
});

test('未闭合元素的大纲范围截止到文本末尾', () => {
  const source = '<svg><rect id="open"';
  const roots = symbolsFor(source);
  const rect = roots[0]?.children[0];
  assert.ok(rect);
  assert.deepEqual(rect.range.end, { line: 0, character: source.length });
});

test('空文档得到空大纲', () => {
  assert.deepEqual(symbolsFor(''), []);
});
