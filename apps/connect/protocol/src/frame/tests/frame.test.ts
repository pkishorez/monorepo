import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { FrameSaid, FrameTold, Tidy, TIDY_PATH, TidyAnswer } from '../index.js';

describe('what the Hub and a framed app say to each other', () => {
  it('read a page that opens, draws or fails, and one that asks for its space', () => {
    for (const said of [
      { _tag: 'FrameOpening' },
      { _tag: 'FrameDrawn' },
      { _tag: 'FrameFailed', why: 'no bundle' },
      { _tag: 'FrameInsetsAsked' },
      { _tag: 'FrameFills', fills: true },
      { _tag: 'PhoneAsked', id: 'a1', ask: { _tag: 'Hello' } },
    ])
      expect(Schema.decodeUnknownSync(FrameSaid)(said)).toEqual(said);
    expect(() =>
      Schema.decodeUnknownSync(FrameSaid)({ _tag: 'FrameInsets' }),
    ).toThrow();
  });

  it('read the space the Hub gives', () => {
    const insets = {
      _tag: 'FrameInsets',
      top: 0,
      right: 0,
      bottom: 34,
      left: 0,
    };
    expect(Schema.decodeUnknownSync(FrameTold)(insets)).toEqual(insets);
  });

  it('keep the Tidy page under /connect/', () => {
    expect(TIDY_PATH).toBe('/connect/tidy');
  });

  it('read a Plan that only says what to keep', () => {
    const plans = [
      { _tag: 'Accounts', keep: ['ada'] },
      { _tag: 'Accounts', keep: [] },
      { _tag: 'Computers', account: 'ada', keep: ['c1'] },
    ];
    for (const plan of plans)
      expect(Schema.decodeUnknownSync(Tidy)(plan)).toEqual(plan);
    expect(() =>
      Schema.decodeUnknownSync(Tidy)({ _tag: 'Computers', keep: [] }),
    ).toThrow();
    expect(() =>
      Schema.decodeUnknownSync(Tidy)({ _tag: 'Drop', ids: ['ada'] }),
    ).toThrow();
  });

  it("read the Tidy page's answers", () => {
    for (const answer of [
      { _tag: 'TidyReady' },
      { _tag: 'Tidied' },
      { _tag: 'TidyFailed', why: 'no bundle' },
    ])
      expect(Schema.decodeUnknownSync(TidyAnswer)(answer)).toEqual(answer);
  });
});
