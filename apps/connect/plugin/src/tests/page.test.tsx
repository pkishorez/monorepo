import { Effect, Layer, Stream } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PageShell,
  Plugin,
  type Reach,
  type Session,
  Transports,
} from '../ui/index.ts';
import { fakeHost } from '../ui/services/host/fake/index.ts';
import { deviceHere } from '../ui/store/tree/tree.ts';
import { BooksPlugin, watchBooks } from './books.ts';
import { files as names, freshPool, keepRows as make } from './pool.ts';
import './media.ts';

vi.mock('../ui/store/tree/pool.ts', async () => ({
  poolHere: (await import('./pool.ts')).pool,
}));

const Books = Plugin.replica(BooksPlugin, { books: { from: watchBooks } });

const Page = Actor.define('AboutPage', {}).build({});

const page = Plugin.ui(
  BooksPlugin,
  View.make(Page, () => <PageShell>A shelf</PageShell>),
  { shows: 'one', replicas: [Books] },
);

const persist = vi.fn(async () => true);

beforeEach(() => {
  freshPool();
  Object.defineProperty(navigator, 'storage', {
    configurable: true,
    value: {
      estimate: async () => ({ usage: 3 * 1024 * 1024, quota: 1e9 }),
      persisted: async () => false,
      persist,
    },
  });
  persist.mockClear();
  document.documentElement.removeAttribute('data-connect-ui');
  document.documentElement.removeAttribute('data-connect-update');
  history.replaceState(null, '', '/');
});

afterEach(() => {
  document.body.replaceChildren();
});

const ADA: Session = {
  account: 'ada',
  computers: [
    { id: 'mac', name: 'Ada-MacBook', online: true, version: '1.2.0' },
    { id: 'nas', name: 'NAS', online: false, version: null },
  ],
  ui: '1.2.0',
};

const mounted = (
  session: Stream.Stream<Session>,
  reach: Reach = { _tag: 'Answers' },
  host?: ReturnType<typeof fakeHost>['layer'],
) => {
  const reload = vi.fn();
  const root = document.createElement('div');
  document.body.append(root);
  const unmount = page.mount(root, {
    transport: Transports.fake({
      session: Stream.concat(session, Stream.never),
      reach: Stream.concat(Stream.make(reach), Stream.never),
      protocol: () => Layer.empty as never,
    }),
    reload,
    host,
  });
  return { root, reload, unmount };
};

const text = () => document.body.textContent ?? '';

const named = (name: string) =>
  [...document.querySelectorAll('button')].find(
    (each) =>
      each.getAttribute('aria-label') === name ||
      each.textContent?.trim().startsWith(name),
  );

const press = (name: string) =>
  vi.waitFor(() => {
    const found = named(name);
    if (found === undefined) throw new Error(`No button ${name}: ${text()}`);
    found.click();
  });

const about = async () => {
  await press('Books');
  await shows('Computers');
  const tab = await vi.waitFor(() => {
    const found = [...document.querySelectorAll('[role=tab]')].find((each) =>
      each.textContent?.startsWith('About'),
    );
    expect(found).toBeDefined();
    return found as HTMLElement;
  });
  tab.click();
};

const shows = (expected: string) =>
  vi.waitFor(() => expect(text()).toContain(expected), { timeout: 5_000 });

describe('the page every app sits in', () => {
  it('names the app and its Computer, and lists every Computer behind them', async () => {
    const { unmount } = mounted(Stream.make(ADA));
    await shows('BooksAda-MacBook');
    await shows('A shelf');
    await press('Books');
    await shows('Ada-MacBookOnline');
    await shows('NASAway');
    unmount();
  });

  it('says the version and what this device keeps, under About', async () => {
    await make('connect-plugin:account:ada:replica/books·mac', [
      { _e: 'books', _d: false },
    ]);
    await make('connect-plugin:account:bob:replica/books·pi', [
      { _e: 'books', _d: false },
    ]);
    const { unmount } = mounted(Stream.make(ADA));
    await shows('A shelf');
    await about();
    await shows('Version 1.2.0Up to date');
    await shows('Saved on this device');
    await shows('Another account');
    await shows('The browser may clear it');
    await press('Keep it');
    await vi.waitFor(() =>
      expect(text()).not.toContain('The browser may clear it'),
    );
    expect(persist).toHaveBeenCalledOnce();
    unmount();
  });

  it('says which page this phone keeps, checks for a newer one, and updates to it', async () => {
    const { layer, host } = fakeHost({
      installed: {
        version: '1.2.0',
        installedAt: Date.UTC(2026, 11, 1, 12),
        newer: null,
        busy: null,
        failed: null,
      },
    });
    const { unmount } = mounted(Stream.make(ADA), { _tag: 'Answers' }, layer);
    await shows('A shelf');
    await about();
    await shows('Version 1.2.0Installed Dec 1, 2026');
    await press('Check for updates');
    await vi.waitFor(() => expect(host.asked).toEqual(['check']));
    await Effect.runPromise(
      host.setInstalled({
        version: '1.2.0',
        installedAt: Date.UTC(2026, 11, 1, 12),
        newer: '1.3.0',
        busy: null,
        failed: null,
      }),
    );
    await shows('Version 1.3.0 is ready');
    await press('Update now');
    await vi.waitFor(() => expect(host.asked).toEqual(['check', 'update']));
    unmount();
  });

  it('shows an official app’s release under About, and switches when it was built to the exact time and back', async () => {
    const version = 'bbbbbbbbbbbb';
    const builtAt = Date.now() - 2 * 60 * 60 * 1000;
    document.documentElement.setAttribute('data-connect-ui', version);
    document.documentElement.setAttribute('data-connect-update', 'current');
    const { unmount } = mounted(
      Stream.make({
        account: 'ada',
        computers: [{ id: 'mac', name: 'Ada-MacBook', online: true, version }],
        ui: version,
        release: { version, note: 'Sorts by date.', builtAt },
      }),
    );
    await shows('BooksAda-MacBook');
    await about();
    await shows(`Version ${version}Sorts by date.Up to date·Built 2 hours ago`);
    const built = named('Built 2 hours ago. Show the exact time');
    expect(built?.querySelector('time')?.dateTime).toBe(
      new Date(builtAt).toISOString(),
    );
    built?.click();
    const seconds = String(new Date(builtAt).getSeconds()).padStart(2, '0');
    await vi.waitFor(() =>
      expect(
        [...document.querySelectorAll('button')].find((each) =>
          each.getAttribute('aria-label')?.endsWith('. Show how long ago'),
        )?.textContent,
      ).toMatch(new RegExp(`^Built .*:\\d\\d:${seconds}`)),
    );
    await press('Built');
    await shows('Built 2 hours ago');
    unmount();
  });

  it('says an update is on its way under the title and in About, while its Computer runs an older Version', async () => {
    const old = 'aaaaaaaaaaaa';
    const version = 'bbbbbbbbbbbb';
    document.documentElement.setAttribute('data-connect-ui', old);
    document.documentElement.setAttribute('data-connect-update', 'current');
    const { unmount } = mounted(
      Stream.make({
        account: 'ada',
        computers: [
          { id: 'mac', name: 'Ada-MacBook', online: true, version: old },
        ],
        ui: old,
        release: { version, note: 'Sorts by date.', builtAt: Date.now() },
      }),
    );
    await shows('BooksUpdating…');
    await about();
    await shows(`Version ${old}Updating to ${version}…`);
    expect(text()).not.toContain('Sorts by date.');
    expect(text()).not.toContain('Built');
    unmount();
  });

  it('opens at About when its address asks, and says the page is updating', async () => {
    document.documentElement.setAttribute('data-connect-ui', '1.1.0');
    document.documentElement.setAttribute('data-connect-update', 'current');
    history.replaceState(null, '', '/?about');
    const { unmount } = mounted(Stream.make(ADA));
    await shows('Updating to 1.2.0…');
    expect(location.search).toBe('');
    document.documentElement.setAttribute('data-connect-update', 'stuck');
    await shows('Version 1.1.01.2.0 opens next time');
    unmount();
  });

  it('clears every account’s copy after a confirm, keeps the device record, and reloads', async () => {
    await make('connect-plugin:account:bob:replica/books·pi', [
      { _e: 'books', _d: false },
    ]);
    history.replaceState(null, '', '/?about');
    const { reload, unmount } = mounted(Stream.make(ADA));
    await shows('A shelf');
    await press('Clear saved data');
    await shows('Clear Books on this device?');
    await press('Cancel');
    await vi.waitFor(() =>
      expect(text()).not.toContain('Clear Books on this device?'),
    );
    expect(reload).not.toHaveBeenCalled();
    await press('Clear saved data');
    await shows('Clear Books on this device?');
    await press('Clear');
    await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce(), {
      timeout: 5_000,
    });
    expect(
      (await names()).filter((name) => name.includes(':account:')),
    ).toEqual([]);
    expect(await names()).toContain('connect-plugin:device');
    expect(await Effect.runPromise(deviceHere().lastAccount)).toBeNull();
    unmount();
  });

  it('says one thing in the middle while there is nothing to show', async () => {
    const { unmount } = mounted(Stream.never, { _tag: 'Offline' });
    await shows('This device is offline');
    await shows('Nothing is saved here yet. Books opens once you’re back');
    expect(text()).not.toContain('A shelf');
    unmount();
  });

  it('says why it isn’t working, and offers to reload', async () => {
    const { unmount } = mounted(
      Stream.make({
        account: 'ada',
        computers: [
          {
            id: 'mac',
            name: 'Ada-MacBook',
            online: true,
            status: { _tag: 'Failed', why: 'Install git.' },
          },
        ],
      }),
    );
    await shows('Books isn’t working');
    await shows('Install git.');
    expect(named('Reload')).toBeDefined();
    unmount();
  });
});
