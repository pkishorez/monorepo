import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { Account, Plugin, type Session, Transports } from '../ui.ts';
import { fakeHost, deviceHere } from '@kestack/connect-plugin-ui/testing';
import { BooksPlugin } from './books.ts';
import { countOf, files as names, freshPool } from './pool.ts';
import './media.ts';

vi.mock('../../../ui/src/store/tree/pool.ts', async () => ({
  poolHere: (await import('./pool.ts')).pool,
}));

const Page = Actor.define('Page', {
  requires: [Account],
  props: Plugin.All,
  data: {
    account: { schema: Schema.String, initial: '' },
  },
}).build({
  data: {
    account: { read: ({ set }) => Effect.flatMap(Account, set) },
  },
});

const PageView = View.make(Page, (self) => (
  <p>
    {self.data.account.value}:{' '}
    {self.props.computers
      .map(({ name, reachable }) => `${name} ${reachable ? 'online' : 'away'}`)
      .join(', ')}
  </p>
));

const page = Plugin.ui(BooksPlugin, PageView, { shows: 'all' });

beforeEach(() => {
  freshPool();
});

const mounted = (session: Stream.Stream<Session>) => {
  const root = document.createElement('div');
  document.body.append(root);
  const unmount = page.mount(root, {
    host: fakeHost({ storage: 'persistent' }).layer,
    transport: Transports.fake({
      session,
      protocol: () => Layer.empty as never,
    }),
  });
  return {
    root,
    unmount: () => {
      unmount();
      root.remove();
    },
  };
};

const seen = (root: HTMLElement, text: string) =>
  vi.waitFor(() => expect(root.textContent).toContain(text), {
    timeout: 5_000,
  });

it('mounts the account a fresh Session answers, and another account on a Store of its own', async () => {
  const session = Effect.runSync(
    SubscriptionRef.make<Session>({
      account: 'ada',
      computers: [{ id: 'mac', name: 'Mac', online: true }],
    }),
  );
  const { root, unmount } = mounted(SubscriptionRef.changes(session));
  await seen(root, 'ada: Mac online');
  Effect.runSync(
    SubscriptionRef.set(session, {
      account: 'bob',
      computers: [{ id: 'nas', name: 'NAS', online: true }],
    }),
  );
  await seen(root, 'bob: NAS online');
  expect(await Effect.runPromise(deviceHere().lastAccount)).toBe('bob');
  const stores = (await names()).filter((name) => name.endsWith('/connect'));
  expect(stores.sort()).toEqual([
    'connect-plugin:account:ada:replica/connect',
    'connect-plugin:account:bob:replica/connect',
  ]);
  unmount();
});

it('lists the Computers it kept, offline, when it is opened offline', async () => {
  const first = mounted(
    Stream.concat(
      Stream.make({
        account: 'ada',
        computers: [
          { id: 'mac', name: 'Mac', online: true },
          { id: 'nas', name: 'NAS', online: false },
        ],
      }),
      Stream.never,
    ),
  );
  await seen(first.root, 'ada: Mac online, NAS away');
  await vi.waitFor(
    async () =>
      expect(
        await countOf(
          'connect-plugin:account:ada:replica/connect',
          'connect',
          'Computer',
        ),
      ).toBe(2),
    { timeout: 5_000 },
  );
  first.unmount();
  const offline = mounted(Stream.never);
  await seen(offline.root, '2 Computers');
  offline.unmount();
});

it('mounts at once from the Host’s account when framed, without waiting for Session', async () => {
  const first = mounted(
    Stream.concat(
      Stream.make({
        account: 'ada',
        computers: [
          { id: 'mac', name: 'Mac', online: true },
          { id: 'nas', name: 'NAS', online: false },
        ],
      }),
      Stream.never,
    ),
  );
  await seen(first.root, 'ada: Mac online, NAS away');
  await vi.waitFor(
    async () =>
      expect(
        await countOf(
          'connect-plugin:account:ada:replica/connect',
          'connect',
          'Computer',
        ),
      ).toBe(2),
    { timeout: 5_000 },
  );
  first.unmount();
  await Effect.runPromise(deviceHere().remember(null));
  const root = document.createElement('div');
  document.body.append(root);
  const unmount = page.mount(root, {
    host: fakeHost({ account: 'ada', storage: 'persistent' }).layer,
    transport: Transports.fake({
      session: Stream.never,
      protocol: () => Layer.empty as never,
    }),
  });
  await seen(root, '2 Computers');
  unmount();
  root.remove();
});
