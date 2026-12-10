import { describe, expect, it } from 'vitest';
import {
  appRowsOf,
  bytesText,
  listingBytesOf,
  storedRowsOf,
} from '../logic/shared/index.ts';

const ada = { id: 'ada', name: 'Ada', email: 'ada@kestack.test', image: null };

const kept = {
  estimate: 3_000_000,
  persistence: 'evictable' as const,
  databases: [
    { name: 'device' as const, account: null, bytes: 2048 },
    { name: 'doors' as const, account: null, bytes: 1024 },
    { name: 'listing' as const, account: 'ada', bytes: 18_432 },
    { name: 'listing' as const, account: 'gone', bytes: 512 },
  ],
};

describe('what This device shows', () => {
  it('names each Listing by its account, and keeps what clearing leaves apart', () => {
    expect(storedRowsOf(kept, [ada])).toEqual([
      {
        key: 'listing:ada',
        title: 'Ada’s Computers and apps',
        caption: 'ada@kestack.test',
        bytes: 18_432,
      },
      {
        key: 'listing:gone',
        title: 'An account no longer signed in',
        caption: 'Goes once Connect next checks who is signed in',
        bytes: 512,
      },
      {
        key: 'connect',
        title: 'Who is signed in, and the app pages opened',
        caption: 'Kept when you clear, so signing out still tidies each app',
        bytes: 3072,
      },
    ]);
    expect(listingBytesOf(kept)).toBe(18_944);
    expect(bytesText(18_432)).toBe('18 KB');
  });

  it('opens each app’s own page with its About screen, or says it can’t', () => {
    expect(
      appRowsOf(
        [],
        [{ name: 'todos' }, { name: 'video' }],
        [
          { plugin: 'todos', url: 'https://todos-plugin.kishore.app/' },
          { plugin: 'video', url: null },
        ],
      ),
    ).toEqual([
      {
        plugin: 'todos',
        title: 'Todos',
        url: 'https://todos-plugin.kishore.app/?about',
      },
      { plugin: 'video', title: 'Video', url: null },
    ]);
  });
});
