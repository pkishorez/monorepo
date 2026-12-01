import { describe, expect, it } from 'vitest';
import {
  highlightLines,
  languageOf,
  parserOf,
  plainLines,
} from '../highlight/highlight.ts';

/*
 * Source cut into lines of words by Lezer, each in the class of what it
 * is; a language found by its name, alias, extension or file name.
 */

describe('languageOf', () => {
  it('finds a language by its name, an alias, an extension or a file', () => {
    expect(languageOf('TypeScript')?.name).toBe('TypeScript');
    expect(languageOf('ts')?.name).toBe('TypeScript');
    expect(languageOf('tsx')?.name).toBe('TSX');
    expect(languageOf('bash')?.name).toBe('Shell');
    expect(languageOf('py')?.name).toBe('Python');
    expect(languageOf('src/main.rs')?.name).toBe('Rust');
  });

  it('finds nothing for no name, or one it does not know', () => {
    expect(languageOf(undefined)).toBeNull();
    expect(languageOf(' ')).toBeNull();
    expect(languageOf('nonsense')).toBeNull();
  });
});

describe('highlightLines', () => {
  it('keeps every character, a line per line, each word in its class', async () => {
    const code = 'const a = "x"; // note\n\nlet b = 2;';
    const lines = highlightLines(code, await parserOf(languageOf('ts')!));
    expect(lines.map((line) => line.map((word) => word.text).join(''))).toEqual(
      code.split('\n'),
    );
    const classOf = (text: string) =>
      lines.flat().find((word) => word.text === text)?.className;
    expect(classOf('const')).toBe('text-(--code-keyword)');
    expect(classOf('"x"')).toBe('text-(--code-string)');
    expect(classOf('// note')).toBe('text-(--code-comment)');
    expect(classOf('2')).toBe('text-(--code-constant)');
  });

  it('is plain before it is highlighted', () => {
    expect(plainLines('a\nb')).toEqual([
      [{ text: 'a', className: '' }],
      [{ text: 'b', className: '' }],
    ]);
  });
});
