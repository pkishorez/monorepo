import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  ABOUT_QUERY,
  Bundle,
  BUNDLE_ENTRY,
  BUNDLE_PATH,
  DoorSession,
  SESSION_PATH,
} from '../../forward/index.js';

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

  it('read a session with the newest release of an official app, with none, and from a door that names none', () => {
    const session = { account: 'ada', computers: [] };
    const release = {
      version: 'aaaaaaaaaaaa',
      note: 'Sorts by date.',
      builtAt: 1_700_000_000_000,
    };
    const read = Schema.decodeUnknownSync(DoorSession);
    expect(read({ ...session, release })).toEqual({ ...session, release });
    expect(
      read({ ...session, release: { ...release, builtAt: null } }).release
        ?.builtAt,
    ).toBeNull();
    expect(read({ ...session, release: null }).release).toBeNull();
    expect(read(session)).toEqual(session);
    expect(() =>
      read({ ...session, release: { note: 'No Version.', builtAt: null } }),
    ).toThrow();
  });
});

describe('the bundle a door gives the phone', () => {
  const file = { path: 'ui/assets/icon.svg', sha256: 'a'.repeat(64), size: 3 };
  const bundle = {
    name: 'todos',
    version: 'b'.repeat(64),
    entry: BUNDLE_ENTRY,
    files: [file],
  };

  it('lives beside the page that lists it, with relative paths', () => {
    expect(BUNDLE_PATH).toBe('/connect/bundle.json');
    expect(
      new URL(file.path, `https://todos-plugin.k.app${BUNDLE_PATH}`).pathname,
    ).toBe('/connect/ui/assets/icon.svg');
    expect(Schema.decodeUnknownSync(Bundle)(bundle)).toEqual(bundle);
  });

  it('refuses a path that leaves the bundle', () => {
    for (const path of ['/index.html', '../ui.mjs', 'ui//x', 'a\\b', ''])
      expect(() =>
        Schema.decodeUnknownSync(Bundle)({
          ...bundle,
          files: [{ ...file, path }],
        }),
      ).toThrow();
  });
});
