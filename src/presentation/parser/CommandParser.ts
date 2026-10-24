import { SvgEditorError } from '../../shared/errors.ts';

export interface Token {
  readonly value: string;
  readonly quoted: boolean;
}

export interface ParsedCommand {
  readonly name: string;
  readonly args: readonly Token[];
}

/**
 * 单行命令解析器。
 *
 * 只做分词：保留每个 token 是否来自双引号，供 `create ... in ...`
 * 或其他位置敏感语法判断。具体参数含义由 CommandDispatcher 解释。
 */
export class CommandParser {
  parse(line: string): ParsedCommand | null {
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed.startsWith('#')) {
      return null;
    }

    const tokens = this.tokenize(trimmed);
    const first = tokens[0];
    if (first === undefined) {
      return null;
    }

    return {
      name: first.value,
      args: tokens.slice(1),
    };
  }

  private tokenize(input: string): Token[] {
    const tokens: Token[] = [];
    let index = 0;

    while (index < input.length) {
      while (index < input.length && /\s/.test(input[index] ?? '')) {
        index += 1;
      }
      if (index >= input.length) {
        break;
      }

      const start = input[index];
      if (start === '"') {
        const result = this.readQuoted(input, index + 1);
        tokens.push({ value: result.value, quoted: true });
        index = result.next;
        continue;
      }

      const begin = index;
      while (index < input.length && !/\s/.test(input[index] ?? '')) {
        index += 1;
      }
      tokens.push({ value: input.slice(begin, index), quoted: false });
    }

    return tokens;
  }

  private readQuoted(input: string, start: number): { value: string; next: number } {
    let index = start;
    let value = '';

    while (index < input.length) {
      const character = input[index] ?? '';
      if (character === '"') {
        return { value, next: index + 1 };
      }
      if (character === '\\') {
        const next = input[index + 1];
        if (next === '"' || next === '\\') {
          value += next;
          index += 2;
          continue;
        }
      }
      value += character;
      index += 1;
    }

    throw new SvgEditorError('unterminated-quote', 'unterminated double quote in command');
  }
}
