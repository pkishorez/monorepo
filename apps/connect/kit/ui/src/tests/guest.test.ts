import {
  Effect,
  Exit,
  Fiber,
  Layer,
  Option,
  Schema,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import { RpcClientError } from 'effect/rpc/RpcClientError';
import { describe, expect, it, vi } from 'vitest';
import { Actor, Runtime } from '@kestack/kabuki';
import type { Storage } from '@kestack/connect-host-contract';
import { Action, Plugin as Define } from '@kestack/connect-plugin-contract';
import { Host } from '../services/host/contract/index.ts';
import { fakeHere } from '../services/here/fake/index.ts';
import { Transport, Transports } from '../shared/index.ts';
import { kitLayer } from '../store/kit.ts';
import { deviceFor } from '../store/tree/tree.ts';
import { Plugin, Replica } from '../index.ts';
import { guestOf, stubHub } from './hub.ts';
import { files, freshPool } from './pool.ts';

vi.mock('../store/tree/pool.ts', async () => ({
  poolHere: (await import('./pool.ts')).pool,
}));

const Book = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  read: Schema.Boolean,
});
type Book = typeof Book.Type;

class NoSuchBook extends Schema.TaggedError<NoSuchBook>()('NoSuchBook', {
  id: Schema.String,
}) {}

const addBook = Action.mutation('add_book', {
  for: 'rpc',
  risk: 'safe',
  input: { title: Schema.String },
  output: Book,
});

const markRead = Action.mutation('mark_read', {
  for: 'rpc',
  risk: 'warning',
  input: { id: Schema.String },
  output: Book,
  error: NoSuchBook,
});

const countTo = Action.stream('count_to', {
  input: { to: Schema.Finite },
  output: Schema.Finite,
});

const watchBooks = Action.stream('watch_books', {
  output: Schema.Array(Book),
});

const BooksPlugin = Define.define({
  name: 'books',
  title: 'Books',
  about: 'Books kept on each Computer.',
  minCli: '0.0.0',
  actions: [addBook, markRead, countTo, watchBooks],
});

const Books = Plugin.collection('books', {
  plugin: BooksPlugin,
  from: watchBooks,
});

const BooksOn = Replica.query('GuestBooksOn', {
  requires: { books: Books },
  args: Schema.Struct({ computer: Schema.String }),
  query:
    ({ computer }, { books }) =>
    (q) =>
      q.from({ book: books.at({ computer }) }),
});

const AddBook = Replica.mutation('AddBook', {
  requires: { books: Books },
  args: Schema.Struct({ computer: Schema.String, title: Schema.String }),
  optimistic: ({ computer, title }, { books }) =>
    books
      .at({ computer })
      .insert({ id: crypto.randomUUID(), title, read: false }),
  run: ({ computer, title }) =>
    Plugin.client(BooksPlugin).on(computer).add_book({ title }),
  commit: (book, { computer }, { books }) =>
    books.at({ computer }).insert([book]),
});

const Shelf = Actor.define('GuestShelf', {
  requires: Replica.requires(BooksOn),
  data: { mac: BooksOn.data },
}).build({
  data: { mac: BooksOn.read(() => ({ computer: 'mac' })) },
});

const books = Plugin.client(BooksPlugin);

const FILE = new TextEncoder().encode('chapter one');

const computer = () => {
  const shelf = Effect.runSync(
    SubscriptionRef.make<ReadonlyArray<Book>>([
      { id: 'b1', title: 'Dune', read: false },
    ]),
  );
  let made = 0;
  return {
    add_book: ({ title }: { title: string }) =>
      Effect.gen(function* () {
        const book = { id: `book-${++made}`, title, read: false };
        yield* SubscriptionRef.update(shelf, (now) => [...now, book]);
        return book;
      }),
    mark_read: ({ id }: { id: string }) =>
      Effect.gen(function* () {
        const found = (yield* SubscriptionRef.get(shelf)).find(
          (book) => book.id === id,
        );
        if (found === undefined) return yield* new NoSuchBook({ id });
        return { ...found, read: true };
      }),
    count_to: ({ to }: { to: number }) =>
      Stream.concat(Stream.range(1, to), Stream.never),
    watch_books: () => SubscriptionRef.changes(shelf),
  };
};

const eventually = (assertion: () => void | Promise<void>) =>
  Effect.promise(() => vi.waitFor(assertion, { timeout: 3000, interval: 5 }));

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const framed = (storage: Storage) =>
  Effect.gen(function* () {
    freshPool();
    const hub = stubHub({
      storage,
      definition: BooksPlugin,
      handlers: computer(),
      files: { 'notes/one.txt': FILE },
      chat: {
        ChatChoices: () =>
          Effect.succeed([
            {
              id: 'mac',
              name: 'Mac',
              online: true,
              tooOld: false,
              models: [{ provider: 'claude' as const, model: 'opus' }],
            },
          ]),
        ChatStart: ({ computer: on, target, model, text }) =>
          Stream.make(
            {
              _tag: 'Started' as const,
              chat: 'c1',
              computer: on,
              target,
              model,
              at: 1,
            },
            { _tag: 'Prompted' as const, text, at: 2 },
          ),
      },
    });
    const host = yield* guestOf(hub);
    const hostLayer = Layer.succeed(Host, host);
    const device = deviceFor(yield* host.storage);
    const transport = Transports.host.pipe(Layer.provide(hostLayer));
    const context = yield* Layer.build(
      kitLayer({
        account: 'ada',
        collections: [Books],
        device,
        here: fakeHere(),
        host: hostLayer,
      }).pipe(Layer.provideMerge(transport)),
    );
    return { hub, host, context };
  });

describe.each(['ephemeral', 'persistent'] as const)(
  'a Guest page opened offline on a %s Host',
  (storage) => {
    it('knows its storage from the Hub’s page, with no word of any Computer', () =>
      live(
        Effect.gen(function* () {
          const hub = stubHub({
            storage,
            offline: true,
            definition: BooksPlugin,
            handlers: {},
          });
          yield* hub.setPage({ account: 'ada', storage });
          const host = yield* guestOf(hub);
          expect(
            yield* host.storage.pipe(Effect.timeoutOption('2 seconds')),
          ).toEqual(Option.some(storage));
        }),
      ));
  },
);

describe.each(['ephemeral', 'persistent'] as const)(
  'a Guest page on a %s Host',
  (storage) => {
    it('calls and streams a Computer through the Host, and cancels a stream it leaves', () =>
      live(
        Effect.gen(function* () {
          const { hub, context } = yield* framed(storage);
          const on = books.on('mac');
          const added = yield* on
            .add_book({ title: 'Emma' })
            .pipe(Effect.provideContext(context));
          expect(added).toMatchObject({ title: 'Emma', read: false });
          const counted = yield* on
            .count_to({ to: 3 })
            .pipe(
              Stream.take(3),
              Stream.runCollect,
              Effect.provideContext(context),
            );
          expect([...counted]).toEqual([1, 2, 3]);
          yield* eventually(() => expect(hub.seen.cancelled).toBe(1));
          expect(hub.seen.calls).toEqual(['mac·add_book', 'mac·count_to']);
        }),
      ));

    it('fails with the action’s typed error, and with a client error when the Host refuses', () =>
      live(
        Effect.gen(function* () {
          const { hub, context } = yield* framed(storage);
          const missing = yield* Effect.flip(
            books
              .on('mac')
              .mark_read({ id: 'nope' })
              .pipe(Effect.provideContext(context)),
          );
          expect(missing).toEqual(new NoSuchBook({ id: 'nope' }));
          yield* hub.refuse('mac');
          const refused = yield* Effect.flip(
            books
              .on('mac')
              .add_book({ title: 'x' })
              .pipe(Effect.provideContext(context)),
          );
          expect(refused).toBeInstanceOf(RpcClientError);
          expect(refused.message).toContain('mac is away');
        }),
      ));

    it('restarts the Plugin on a Computer through the Host, and says why it can’t', () =>
      live(
        Effect.gen(function* () {
          const { hub, context } = yield* framed(storage);
          const transport = yield* Effect.provideContext(Transport, context);
          yield* transport.reload('mac');
          expect(hub.seen.restarted).toEqual(['mac']);
          yield* hub.refuse('mac');
          expect(yield* Effect.flip(transport.reload('mac'))).toBe(
            'mac is away',
          );
        }),
      ));

    it('tells the Version its Computers serve, apart from the one it runs', () =>
      live(
        Effect.gen(function* () {
          const { hub, context } = yield* framed(storage);
          const transport = yield* Effect.provideContext(Transport, context);
          yield* hub.setPage({
            version: { version: '1.1.0', note: '', builtAt: null },
            update: { state: 'updating', served: '1.2.0' },
          });
          const session = yield* transport.session.pipe(
            Stream.filter(({ ui }) => ui === '1.2.0'),
            Stream.runHead,
            Effect.timeout('2 seconds'),
          );
          expect(session._tag).toBe('Some');
        }),
      ));

    it('syncs a Collection and keeps what a mutation answers, in the storage the Host’s storage asks for', () =>
      live(
        Effect.gen(function* () {
          const { context } = yield* framed(storage);
          const runtime = yield* Runtime.scoped(Shelf, {
            layer: Layer.succeedContext(context),
          });
          const titles = () => {
            const { value } = runtime.root.data.mac;
            return value._tag === 'Pending'
              ? null
              : (value.value ?? []).map(({ title }) => title).sort();
          };
          yield* eventually(() => expect(titles()).toEqual(['Dune']));
          const added = yield* AddBook.effect
            .run({ computer: 'mac', title: 'Emma' })
            .pipe(Effect.provideContext(context));
          expect(added.title).toBe('Emma');
          yield* eventually(() => expect(titles()).toEqual(['Dune', 'Emma']));
          const kept = (yield* Effect.promise(files)).filter(
            (name) => name === 'replica/ada',
          );
          if (storage === 'persistent') expect(kept).not.toEqual([]);
          else expect(kept).toEqual([]);
        }),
      ));

    it('reads a file in ranges, links it, and says when it is gone', () =>
      live(
        Effect.gen(function* () {
          const { host } = yield* framed(storage);
          const parts = yield* host
            .readFile({
              computer: 'mac',
              path: 'notes/one.txt',
              range: { offset: 8, length: 3 },
            })
            .pipe(Stream.runCollect);
          expect([...parts]).toEqual([
            { _tag: 'Head', size: FILE.byteLength, type: 'text/plain' },
            { _tag: 'Bytes', bytes: FILE.slice(8, 11) },
          ]);
          const link = yield* host.fileLink({
            computer: 'mac',
            path: 'notes/one.txt',
          });
          expect(link.url).toBe('https://hub.test/file/mac/notes/one.txt');
          const gone = yield* Effect.flip(
            Stream.runCollect(
              host.readFile({ computer: 'mac', path: 'notes/two.txt' }),
            ),
          );
          expect(gone._tag).toBe('FileNotFound');
        }),
      ));

    it('asks the Hub’s agent and starts a chat', () =>
      live(
        Effect.gen(function* () {
          const { host } = yield* framed(storage);
          const [choice] = yield* host.agent.choices;
          expect(choice?.models).toEqual([
            { provider: 'claude', model: 'opus' },
          ]);
          const events = yield* host.agent
            .start({
              computer: 'mac',
              target: 'mac',
              model: { provider: 'claude', model: 'opus' },
              text: 'hello',
            })
            .pipe(Stream.runCollect);
          expect([...events].map(({ _tag }) => _tag)).toEqual([
            'Started',
            'Prompted',
          ]);
          const notes = yield* Effect.flip(host.agent.notes('mac'));
          expect(notes.why).toBe('No agent here');
        }),
      ));

    it('feels, notifies and takes shared links on the phone, and draws the page once', () =>
      live(
        Effect.gen(function* () {
          const { hub, host } = yield* framed(storage);
          yield* host.feel('snap');
          yield* host.notify({ title: 'Kept', body: 'Dune' });
          yield* host.setFills(true);
          yield* host.ready;
          const waiting = yield* Effect.forkScoped(
            host.links.pipe(Stream.take(1), Stream.runCollect),
          );
          yield* hub.share({ id: 'l1', url: 'https://a.test', at: 1 });
          const [link] = yield* Fiber.join(waiting);
          yield* host.takeLink(link!.id);
          expect(hub.seen.felt).toEqual(['snap']);
          expect(hub.seen.notified).toEqual(['Kept']);
          expect(hub.seen.immersive).toEqual([true]);
          expect(hub.seen.drawn).toBe(1);
          expect(hub.seen.taken).toEqual(['l1']);
          const exit = yield* Effect.exit(
            host.download({ id: 'd', url: 'https://x', title: 'X' }),
          );
          expect(Exit.isFailure(exit)).toBe(true);
        }),
      ));

    it('asks the Hub to open an https link and save a file, and refuses the rest before asking', () =>
      live(
        Effect.gen(function* () {
          const { hub, host } = yield* framed(storage);
          yield* host.openLink('https://example.com/post');
          yield* host.saveFile({
            name: 'lesson.txt',
            type: 'text/plain;charset=utf-8',
            bytes: new TextEncoder().encode('hello'),
          });
          const link = yield* Effect.flip(host.openLink('javascript:alert(1)'));
          const file = yield* Effect.flip(
            host.saveFile({
              name: '../lesson.txt',
              type: 'text/plain',
              bytes: new Uint8Array(),
            }),
          );
          expect([link._tag, file._tag]).toEqual([
            'HostRefused',
            'HostRefused',
          ]);
          expect(hub.seen.opened).toEqual(['https://example.com/post']);
          expect(hub.seen.saved).toEqual([
            'lesson.txt text/plain;charset=utf-8 hello',
          ]);
        }),
      ));
  },
);
