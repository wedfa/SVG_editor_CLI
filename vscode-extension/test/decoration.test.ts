import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { isSvgPath, SVG_BADGE, SVG_BADGE_TOOLTIP } from '../src/core/fileDecoration';

test('徽标文本不超过 VSCode 的 2 字符限制', () => {
  assert.equal(SVG_BADGE, '[]');
  assert.equal(SVG_BADGE.length <= 2, true);
  assert.equal(typeof SVG_BADGE_TOOLTIP, 'string');
});

test('只有 .svg 后缀的文件算 SVG', () => {
  const svgFiles = [
    'example.svg',
    '/repo/fixtures/example.svg',
    'C:\\repo\\fixtures\\example.svg',
    '/repo/EXAMPLE.SVG',
    '/repo/a.b.svg',
  ];
  for (const path of svgFiles) {
    assert.equal(isSvgPath(path), true, path);
  }

  const otherFiles = [
    '/repo/fixtures/plain.txt',
    '/repo/fixtures/example.svg.txt',
    '/repo/fixtures/example.svgz',
    '/repo/fixtures/example.svg.bak',
    '/repo/fixtures/svg',
    '/repo/fixtures/.svg',
    '',
  ];
  for (const path of otherFiles) {
    assert.equal(isSvgPath(path), false, path);
  }
});
