import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { ABOUT_QUERY, DoorSession, SESSION_PATH } from '../index.js';

describe("a Plugin door's own routes", () => {
  it('live under /connect/, apart from the Plugin UI and its Computers', () => {
    expect(SESSION_PATH).toBe('/connect/computers');
    expect(ABOUT_QUERY).toBe('about');
  });

  it('read a session with its account, and a Computer with or without its kind, Version and Status', () => {
    const session = {
      account: 'ada',
      computers: [
        { id: 'c1', name: 'Desk', online: true, kind: 'mac', version: '1.2.0' },
        { id: 'c4', name: 'Pi', online: true, kind: 'linux', version: null },
        { id: 'c2', name: 'Box', online: false, kind: null },
        { id: 'c3', name: 'Old', online: false },
        {
          id: 'c5',
          name: 'Mini',
          online: true,
          status: { _tag: 'Failed', why: 'yt-dlp is not installed' },
        },
      ],
    };
    expect(Schema.decodeUnknownSync(DoorSession)(session)).toEqual(session);
    expect(() =>
      Schema.decodeUnknownSync(DoorSession)({ computers: [] }),
    ).toThrow();
  });
});
