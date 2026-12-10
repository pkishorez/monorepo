import 'fake-indexeddb/auto';
import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { Account, Plugin, type Session, Transports } from '../ui/index.ts';
import { idbDevice } from '../ui/store/tree/tree.ts';
import { BooksPlugin } from './books.ts';

const Page = Actor.define('Page', {
  requires: [Plugin.Connect, Account],
  data: {
    account: { schema: Schema.String, initial: '' },
    computers: Plugin.Computers.result,
  },
}).build({
  data: {
    account: { read: ({ set }) => Effect.flatMap(Account, set) },
    computers: Plugin.Computers.follow(() => ({})),
  },
});

const PageView = View.make(Page, (self) => (
  <p>
    {self.data.account.value}:{' '}
    {Plugin.computersOf(self.data.computers.value)
      .map(({ name, online }) => `${name} ${online ? 'online' : 'offline'}`)
      .join(', ')}
  </p>
));

const page = Plugin.ui(BooksPlugin, PageView);

const names = async () =>
  (await indexedDB.databases()).flatMap(({ name }) =>
    name === undefined ? [] : [name],
  );

beforeEach(async () => {
  for (const name of await names())
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = request.onerror = resolve;
    });
});

const mounted = (session: Stream.Stream<Session>) => {
  const root = document.createElement('div');
  document.body.append(root);
  const unmount = page.mount(root, {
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
  vi.waitFor(() => expect(root.textContent).toBe(text), { timeout: 5_000 });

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
  expect(await Effect.runPromise(idbDevice().lastAccount)).toBe('bob');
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
  await seen(first.root, 'ada: Mac online, NAS offline');
  first.unmount();
  const offline = mounted(Stream.never);
  await seen(offline.root, 'ada: Mac offline, NAS offline');
  offline.unmount();
});
