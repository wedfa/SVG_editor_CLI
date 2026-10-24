import test from 'node:test';
import assert from 'node:assert/strict';

import { CommandParser } from '../../src/presentation/parser/CommandParser.ts';

test('parser: tokenizes quoted text and keeps # colors', () => {
  const parser = new CommandParser();
  const parsed = parser.parse('create text t1 10 20 "Hello # world"');
  assert.equal(parsed?.name, 'create');
  assert.deepEqual(
    parsed?.args.map((token) => token.value),
    ['text', 't1', '10', '20', 'Hello # world'],
  );
  assert.equal(parsed?.args[4]?.quoted, true);

  const set = parser.parse('set t1 fill #ff0000');
  assert.deepEqual(set?.args.map((token) => token.value), ['t1', 'fill', '#ff0000']);
});

test('parser: ignores blank lines and full-line comments', () => {
  const parser = new CommandParser();
  assert.equal(parser.parse(''), null);
  assert.equal(parser.parse('   '), null);
  assert.equal(parser.parse('  # a comment'), null);
});

test('parser: supports escaped quotes inside quoted arguments', () => {
  const parser = new CommandParser();
  const parsed = parser.parse('set t1 text "say \\"hi\\""');
  assert.equal(parsed?.args[2]?.value, 'say "hi"');
});

test('parser: rejects an unterminated quote', () => {
  const parser = new CommandParser();
  assert.throws(() => parser.parse('set t1 text "oops'), /unterminated double quote/);
});
