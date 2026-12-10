import { Option, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { PhoneAnswered, PhoneAsked, PhoneTold } from '../index.js';

const asked = Schema.decodeUnknownOption(PhoneAsked);

describe('the line between an app’s frame and the Hub', () => {
  it('carries every ask with an id', () => {
    for (const ask of [
      { _tag: 'Hello' },
      { _tag: 'Feel', touch: 'snap' },
      { _tag: 'Notify', title: 'Kept', body: 'Talk is on this phone' },
      { _tag: 'Download', id: 'c1:talk', url: 'https://x/y', title: 'Talk' },
      { _tag: 'Downloads' },
      { _tag: 'Read', id: 'c1:talk', offset: 0, length: 2 * 1024 * 1024 },
      { _tag: 'Remove', id: 'c1:talk' },
      { _tag: 'Links' },
      { _tag: 'LinkTaken', id: 'l1' },
    ])
      expect(Option.isSome(asked({ _tag: 'PhoneAsked', id: 'a1', ask }))).toBe(
        true,
      );
  });

  it('refuses an ask with no id, an unknown touch, or a piece too big', () => {
    expect(
      Option.isNone(asked({ _tag: 'PhoneAsked', ask: { _tag: 'Hello' } })),
    ).toBe(true);
    expect(
      Option.isNone(
        asked({
          _tag: 'PhoneAsked',
          id: 'a',
          ask: { _tag: 'Feel', touch: 'buzz' },
        }),
      ),
    ).toBe(true);
    expect(
      Option.isNone(
        asked({
          _tag: 'PhoneAsked',
          id: 'a',
          ask: { _tag: 'Read', id: 'x', offset: 0, length: 64 * 1024 * 1024 },
        }),
      ),
    ).toBe(true);
  });

  it('answers a piece as bytes, and tells news of downloads and links', () => {
    const piece = Schema.decodeUnknownSync(PhoneAnswered)({
      _tag: 'PhoneAnswered',
      id: 'a1',
      answer: { _tag: 'Piece', bytes: new Uint8Array([1, 2]), eof: true },
    });
    expect(piece.answer._tag).toBe('Piece');
    expect(
      Schema.decodeUnknownSync(PhoneTold)({
        _tag: 'PhoneTold',
        news: {
          _tag: 'LinkShared',
          link: { id: 'l1', url: 'https://a', at: 1 },
        },
      }).news._tag,
    ).toBe('LinkShared');
  });
});
