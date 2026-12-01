import { describe, expect, it } from 'vitest';
import { blocksOf, listsApart } from '../blocks.ts';

/*
 * Markdown cut into top-level blocks only where one surely starts, so the
 * blocks joined again are the text, and each reads as it did in the whole.
 */

const cut = (text: string) => {
  const blocks = blocksOf(text);
  expect(blocks.join('\n')).toBe(text);
  return blocks;
};

describe('blocksOf', () => {
  it('cuts at a blank line before a paragraph, a heading or a fence', () => {
    expect(
      cut(
        '# Title\n\nOne line.\nStill one.\n\n```ts\nconst a = 1;\n```\n\nEnd.',
      ),
    ).toEqual([
      '# Title\n',
      'One line.\nStill one.\n',
      '```ts\nconst a = 1;\n```\n',
      'End.',
    ]);
  });

  it('never cuts inside a fenced code block, blank lines and all', () => {
    expect(cut('```\na\n\nb\n\n```\n\nafter')).toEqual([
      '```\na\n\nb\n\n```\n',
      'after',
    ]);
    // Still open while it streams: all of it is one block.
    expect(cut('Before.\n\n~~~py\nx = 1\n\ny = 2')).toEqual([
      'Before.\n',
      '~~~py\nx = 1\n\ny = 2',
    ]);
  });

  it('keeps a list whole, its items apart or not, and what is indented under them', () => {
    expect(
      cut('Steps:\n\n1. one\n\n2. two\n\n   more of two\n- three\n\nDone.'),
    ).toEqual([
      'Steps:\n\n1. one\n\n2. two\n\n   more of two\n- three\n',
      'Done.',
    ]);
  });

  it('keeps a table whole', () => {
    expect(cut('| a | b |\n| - | - |\n\n| 1 | 2 |')).toEqual([
      '| a | b |\n| - | - |\n\n| 1 | 2 |',
    ]);
  });

  it('does not cut text whose link references or footnotes reach across blocks', () => {
    expect(
      cut('See [the docs][d].\n\nMore.\n\n[d]: https://x.dev'),
    ).toHaveLength(1);
    expect(cut('A note.[^1]\n\nMore.\n\n[^1]: The note.')).toHaveLength(1);
    expect(cut('<!-- note\n\n# Hidden\n-->\n\nShown.')).toHaveLength(1);
  });

  it('is one block for text with no blank line', () => {
    expect(cut('Just words, arriving')).toEqual(['Just words, arriving']);
    expect(cut('')).toEqual(['']);
  });
});

describe('listsApart', () => {
  it('sets a list apart from the label line just above it', () => {
    expect(listsApart('**Verifiability**\n2. one\n3. two')).toBe(
      '**Verifiability**\n\n2. one\n3. two',
    );
    expect(listsApart('Steps:\n- one\n- two')).toBe('Steps:\n\n- one\n- two');
    expect(listsApart('Intro.\n\nLabel\n1) one')).toBe(
      'Intro.\n\nLabel\n\n1) one',
    );
  });

  it('leaves a list alone inside, its items, their lines and what they carry on', () => {
    const list = '1. one\n   more of one\n2. two\nlazy line of two\n3. three';
    expect(listsApart(list)).toBe(list);
    const loose = '1. one\n\n   a paragraph of one\n2. two';
    expect(listsApart(loose)).toBe(loose);
    const nested = 'Label\n\n- one\n  2. nested';
    expect(listsApart(nested)).toBe(nested);
  });

  it('leaves code, headings, quotes and tables alone', () => {
    const fenced = '```md\nLabel\n2. not a list\n```';
    expect(listsApart(fenced)).toBe(fenced);
    expect(listsApart('```\ncode\n```\nAfter\n2. two')).toBe(
      '```\ncode\n```\nAfter\n\n2. two',
    );
    for (const text of ['# Title\n2. two', '> quote\n2. two', '| a |\n- b'])
      expect(listsApart(text)).toBe(text);
  });

  it('leaves a year or a bare number at a line’s start as words', () => {
    for (const text of ['It was\n2026. Then more', 'Count\n2.', 'Count\n-'])
      expect(listsApart(text)).toBe(text);
  });

  it('decides each line by those above it, so streaming never rewrites what came before', () => {
    const text = 'Here.\n\n**Start**\n1. one\n\n**Next**\n2. two\n3. three';
    const whole = listsApart(text);
    for (let at = 1; at <= text.length; at++) {
      const part = listsApart(text.slice(0, at));
      const settled = part.slice(0, part.lastIndexOf('\n') + 1);
      expect(whole.startsWith(settled)).toBe(true);
    }
  });

  it('keeps a label and the list under it in one block, so only the last block draws again', () => {
    expect(
      blocksOf(listsApart('Intro.\n\n**Label**\n2. two\n3. three\n\nEnd.')),
    ).toEqual(['Intro.\n', '**Label**\n\n2. two\n3. three\n', 'End.']);
  });
});
