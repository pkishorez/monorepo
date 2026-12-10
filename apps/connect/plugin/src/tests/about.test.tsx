import { Effect, Layer, Stream } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PageShell, Plugin, type Session, Transports } from '../ui/index.ts';
import { deviceHere } from '../ui/store/tree/tree.ts';
import { BooksPlugin, watchBooks } from './books.ts';
import { files as names, freshPool, keepRows as make } from './pool.ts';

vi.mock('../ui/store/tree/pool.ts', async () => ({
  poolHere: (await import('./pool.ts')).pool,
}));

const Books = Plugin.replica(BooksPlugin, { books: { from: watchBooks } });

const Page = Actor.define('AboutPage', {}).build({});

const page = Plugin.ui(
  BooksPlugin,
  View.make(Page, () => <PageShell title="Books">A shelf</PageShell>),
  { replicas: [Books] },
);

const persist = vi.fn(async () => true);

beforeEach(() => {
  freshPool();
  Element.prototype.getAnimations = () => [];
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as never;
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

const mounted = (session: Stream.Stream<Session>) => {
  const reload = vi.fn();
  const root = document.createElement('div');
  document.body.append(root);
  const unmount = page.mount(root, {
    transport: Transports.fake({
      session: Stream.concat(session, Stream.never),
      protocol: () => Layer.empty as never,
    }),
    reload,
  });
  return { root, reload, unmount };
};

const text = () => document.body.textContent ?? '';

const button = (name: string) => {
  const found = [...document.querySelectorAll('button')].find(
    (each) =>
      each.getAttribute('aria-label') === name ||
      each.textContent?.trim() === name,
  );
  if (found === undefined) throw new Error(`No button ${name}: ${text()}`);
  return found;
};

const shows = (expected: string) =>
  vi.waitFor(() => expect(text()).toContain(expected), { timeout: 5_000 });

describe('the About screen every app page has', () => {
  it('opens from the header, with each Computer’s Version and what this device keeps', async () => {
    await make('connect-plugin:account:ada:replica/books·mac', [
      { _e: 'books', _d: false },
      { _e: 'books', _d: false },
    ]);
    await make('connect-plugin:account:bob:replica/books·pi', [
      { _e: 'books', _d: false },
    ]);
    const { unmount } = mounted(Stream.make(ADA));
    await shows('A shelf');
    button('About Books').click();
    await shows('On this device');
    await shows('Ada-MacBookVersion 1.2.0');
    await shows('NASOffline · Version unknown');
    await shows('This pageVersion 1.2.0 · Up to date');
    await shows('About 3 MB');
    await shows('Ada-MacBook2 rows');
    await shows('Another accountSigned in here before');
    await shows('The browser may clear it');
    button('Keep it').click();
    await shows('Kept by the browser');
    expect(persist).toHaveBeenCalledOnce();
    unmount();
  });

  it('says the page is updating while the door serves a newer Version than it loaded', async () => {
    document.documentElement.setAttribute('data-connect-ui', '1.1.0');
    document.documentElement.setAttribute('data-connect-update', 'current');
    history.replaceState(null, '', '/?about');
    const { unmount } = mounted(Stream.make(ADA));
    await shows('Updating to 1.2.0…');
    expect(location.search).toBe('');
    document.documentElement.setAttribute('data-connect-update', 'stuck');
    await shows('Version 1.1.0 · 1.2.0 opens next time');
    unmount();
  });

  it('clears every account’s copy on this device after a confirm, keeps the device record, and reloads', async () => {
    await make('connect-plugin:account:bob:replica/books·pi', [
      { _e: 'books', _d: false },
    ]);
    history.replaceState(null, '', '/?about');
    const { reload, unmount } = mounted(Stream.make(ADA));
    await shows('On this device');
    button('Clear this app’s data on this device…').click();
    await shows('Clear Books on this device?');
    button('Cancel').click();
    await vi.waitFor(() =>
      expect(text()).not.toContain('Clear Books on this device?'),
    );
    expect(reload).not.toHaveBeenCalled();
    button('Clear this app’s data on this device…').click();
    await shows('Clear and reload');
    button('Clear and reload').click();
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

  it('waits for the network before it names any Version', async () => {
    history.replaceState(null, '', '/?about');
    await Effect.runPromise(deviceHere().remember('ada'));
    const { unmount } = mounted(Stream.empty);
    await shows('Each Computer’s Version shows once this device is online.');
    await shows('This pageVersion unknown');
    unmount();
  });
});
