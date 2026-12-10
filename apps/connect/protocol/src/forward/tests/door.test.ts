import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  ABOUT_QUERY,
  DoorSession,
  SESSION_PATH,
  Tidy,
  TIDY_PATH,
  TidyAnswer,
} from '../index.js';

describe("a Plugin door's own routes", () => {
  it('live under /connect/, apart from the Plugin UI and its Computers', () => {
    expect(SESSION_PATH).toBe('/connect/computers');
    expect(TIDY_PATH).toBe('/connect/tidy');
    expect(ABOUT_QUERY).toBe('about');
  });

  it('read a session with its account, and a Computer with or without its kind and Version', () => {
    const session = {
      account: 'ada',
      computers: [
        { id: 'c1', name: 'Desk', online: true, kind: 'mac', version: '1.2.0' },
        { id: 'c4', name: 'Pi', online: true, kind: 'linux', version: null },
        { id: 'c2', name: 'Box', online: false, kind: null },
        { id: 'c3', name: 'Old', online: false },
      ],
    };
    expect(Schema.decodeUnknownSync(DoorSession)(session)).toEqual(session);
    expect(() =>
      Schema.decodeUnknownSync(DoorSession)({ computers: [] }),
    ).toThrow();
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
