import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { parseSvgOutline } from '../src/core/svgOutline';
import type { OutlineNode } from '../src/core/svgOutline';

const EXAMPLE = [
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

function names(nodes: readonly OutlineNode[]): string[] {
  return nodes.map((node) => node.name);
}

test('嵌套分组：保留层级、顺序与 标签名#id', () => {
  const roots = parseSvgOutline(EXAMPLE);
  assert.equal(roots.length, 1);
  const svg = roots[0];
  assert.ok(svg);
  assert.equal(svg.name, 'svg');
  assert.equal(svg.id, null);
  assert.deepEqual(names(svg.children), ['g#flow']);

  const flow = svg.children[0];
  assert.ok(flow);
  assert.equal(flow.name, 'g#flow');
  assert.deepEqual(names(flow.children), ['rect#start', 'g#nested']);

  const nested = flow.children[1];
  assert.ok(nested);
  assert.deepEqual(names(nested.children), ['text']);
});

test('无 id 元素只显示标签名，文本作为 detail', () => {
  const roots = parseSvgOutline(EXAMPLE);
  const flow = roots[0]?.children[0];
  assert.ok(flow);
  const nested = flow.children[1];
  assert.ok(nested);
  const text = nested.children[0];
  assert.ok(text);
  assert.equal(text.tagName, 'text');
  assert.equal(text.id, null);
  assert.equal(text.name, 'text');
  assert.equal(text.text, 'Hello & SVG');
});

test('偏移覆盖开始标签与结束标签，可定位到第 3 行', () => {
  const roots = parseSvgOutline(EXAMPLE);
  const svg = roots[0];
  assert.ok(svg);
  const flow = svg.children[0];
  assert.ok(flow);
  const rect = flow.children[0];
  assert.ok(rect);
  assert.equal(rect.startOffset, EXAMPLE.indexOf('    <rect id="start"') + 4);
  assert.equal(rect.startOffset + 1, EXAMPLE.indexOf('<rect id="start"') + 1);
  assert.equal(rect.selfClosing, true);
  assert.equal(rect.tagEndOffset, EXAMPLE.indexOf('width="120" height="60"/>') + 'width="120" height="60"/>'.length);
  assert.equal(rect.endOffset, rect.tagEndOffset);

  const nested = flow.children[1];
  assert.ok(nested);
  const nestedClosing = EXAMPLE.indexOf('</g>', EXAMPLE.indexOf('<g id="nested"'));
  assert.equal(nested.endOffset, nestedClosing + '</g>'.length);
  assert.equal(EXAMPLE.slice(rect.startOffset, rect.endOffset).startsWith('<rect id="start"'), true);
  assert.equal(EXAMPLE.slice(rect.startOffset, rect.endOffset).endsWith('/>'), true);
  assert.equal(svg.endOffset, EXAMPLE.trimEnd().length);
});

test('不完全 XML：截断的开始标签不抛错并返回部分结构', () => {
  const source = '<svg><g id="a"><rect id="b"';
  const roots = parseSvgOutline(source);
  assert.equal(roots.length, 1);
  const svg = roots[0];
  assert.ok(svg);
  const group = svg.children[0];
  assert.ok(group);
  assert.equal(group.name, 'g#a');
  const rect = group.children[0];
  assert.ok(rect);
  assert.equal(rect.name, 'rect#b');
  assert.equal(rect.endOffset, source.length);
  assert.equal(rect.tagEndOffset, source.length);
  assert.equal(svg.endOffset, source.length);
});

test('不完全 XML：未闭合的祖先在文本末尾收口', () => {
  const source = '<svg><g id="a"></g>';
  const roots = parseSvgOutline(source);
  const svg = roots[0];
  assert.ok(svg);
  assert.equal(svg.children.length, 1);
  const group = svg.children[0];
  assert.ok(group);
  assert.equal(group.name, 'g#a');
  assert.equal(group.endOffset, source.indexOf('</g>') + 4);
  assert.equal(svg.endOffset, source.length);
});

test('不完全 XML：悬空结束标签被忽略，空输入返回空数组', () => {
  const roots = parseSvgOutline('<svg></g></svg>');
  const svg = roots[0];
  assert.ok(svg);
  assert.equal(svg.name, 'svg');
  assert.deepEqual(svg.children, []);

  assert.deepEqual(parseSvgOutline(''), []);
  assert.deepEqual(parseSvgOutline('   '), []);
  assert.deepEqual(parseSvgOutline('not xml at all'), []);
});

test('忽略注释、CDATA、处理指令与 DOCTYPE', () => {
  const source = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">',
    '<!-- <rect id="ghost"/> -->',
    '<svg>',
    '  <![CDATA[<circle id="also-ghost"/>]]>',
    '  <rect id="real"/>',
    '</svg>',
  ].join('\n');
  const roots = parseSvgOutline(source);
  assert.equal(roots.length, 1);
  const svg = roots[0];
  assert.ok(svg);
  assert.deepEqual(names(svg.children), ['rect#real']);
});

test('多个顶层元素都能出现在结果中', () => {
  const roots = parseSvgOutline('<svg/><g id="later"/>');
  assert.deepEqual(names(roots), ['svg', 'g#later']);
});

test('自闭合元素没有子节点', () => {
  const roots = parseSvgOutline('<svg><use href="#a"/></svg>');
  const svg = roots[0];
  assert.ok(svg);
  const use = svg.children[0];
  assert.ok(use);
  assert.equal(use.selfClosing, true);
  assert.deepEqual(use.children, []);
});
