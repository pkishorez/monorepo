import { describe, expect, it } from 'vitest';
import { plainTextOf } from '../index.ts';

/*
 * plainTextOf reads Markdown as plain words, line for line, for a line
 * that previews it.
 */

describe('plainTextOf', () => {
  it.each([
    ['# Dear Sam', 'Dear Sam'],
    ['### A heading', 'A heading'],
    ['Some **bold**, *italic* and ***both***', 'Some bold, italic and both'],
    ['`code` and __strong__ and _em_', 'code and strong and em'],
    ['- an item', 'an item'],
    ['  1. a numbered item', 'a numbered item'],
    ['> a quote', 'a quote'],
    ['> - a list in a quote', 'a list in a quote'],
    ['- [x] done', 'done'],
    ['Read [this](https://example.com) now', 'Read this now'],
    ['![a picture](a.png)', 'a picture'],
    ['5 \\* 3 and a\\_b', '5 * 3 and a_b'],
    ['snake_case_words stay', 'snake_case_words stay'],
    ['a line break  ', 'a line break'],
    ['```', ''],
    ['---', ''],
    ['Plain words.', 'Plain words.'],
  ])('reads %j as %j', (markdown, plain) => {
    expect(plainTextOf(markdown)).toBe(plain);
  });

  it('keeps the lines', () => {
    expect(plainTextOf('# Title\n\n**Hi** there')).toBe('Title\n\nHi there');
  });
});
