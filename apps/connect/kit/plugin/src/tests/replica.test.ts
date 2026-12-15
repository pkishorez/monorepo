import {
  Deferred,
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
import { Actor, Runtime } from '@kestack/kabuki';
import { ReplicaStorage } from '@kestack/replica-toolkit';
import { describe, expect, it, vi } from 'vitest';
import { Plugin as Server } from '../server.ts';
import { type Computer, Plugin, Replica, Transports } from '../ui.ts';
import {
  fakeHere,
  kitLayer,
  Computers,
  lastSeenOf,
  pick,
  Picked,
  pickedOf,
  memoryDevice,
  Saved,
  fakeHost,
} from '@kestack/connect-plugin-ui/testing';
import {
  Book,
  BooksPlugin,
  booksServer,
  NoSuchBook,
  watchBooks,
} from './books.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const eventually = (assertion: () => void) =>
  Effect.promise(() => vi.waitFor(assertion, { timeout: 3000, interval: 5 }));

const Books = Plugin.collection('books', {
  plugin: BooksPlugin,
  from: watchBooks,
});

const BooksOn = Replica.query('BooksOn', {
  requires: { books: Books },
  args: Schema.Struct({ computer: Schema.String }),
  query:
    ({ computer }, { books }) =>
    (q) =>
      q.from({ book: books.at({ computer }) }),
});

const shelf = Plugin.client(BooksPlugin);

const AddBook = Replica.mutation('AddBook', {
  requires: { books: Books },
  args: Schema.Struct({ computer: Schema.String, title: Schema.String }),
  optimistic: ({ computer, title }, { books }) =>
    books
      .at({ computer })
      .insert({ id: crypto.randomUUID(), title, read: false }),
  run: ({ computer, title }) => shelf.on(computer).add_book({ title }),
  commit: (book, { computer }, { books }) =>
    books.at({ computer }).upsert([book]),
});

const BookOn = Schema.Struct({ computer: Schema.String, id: Schema.String });

const RemoveBook = Replica.mutation('RemoveBook', {
  requires: { books: Books },
  args: BookOn,
  error: NoSuchBook,
  optimistic: ({ computer, id }, { books }) =>
    books.at({ computer }).delete(id),
  run: ({ computer, id }) => shelf.on(computer).remove_book({ id }),
  commit: (_, { computer, id }, { books }) =>
    books.at({ computer }).remove([id]),
});

const AddBookUnkept = Replica.mutation('AddBookUnkept', {
  requires: { books: Books },
  args: AddBook.args,
  optimistic: () => undefined,
  run: ({ computer, title }) => shelf.on(computer).add_book({ title }),
  commit: () => {
    throw new Error('this device is full');
  },
});

const MarkRead = Replica.mutation('MarkRead', {
  requires: { books: Books },
  args: BookOn,
  error: NoSuchBook,
  optimistic: () => undefined,
  run: ({ computer, id }) => shelf.on(computer).mark_read({ id }),
});

const Shelves = Actor.define('Shelves', {
  requires: Replica.requires(BooksOn, Computers),
  data: {
    mac: BooksOn.data,
    nas: BooksOn.data,
    computers: Computers.data,
  },
}).build({
  data: {
    mac: BooksOn.read(() => ({ computer: 'mac' })),
    nas: BooksOn.read(() => ({ computer: 'nas' })),
    computers: Computers.read(() => ({})),
  },
});

const both: ReadonlyArray<Computer> = [
  { id: 'mac', name: 'Mac', online: true },
  { id: 'nas', name: 'NAS', online: true },
];

const worldWith = (answering?: Deferred.Deferred<void>) =>
  Effect.gen(function* () {
    const computers = yield* SubscriptionRef.make(both);
    const mac = yield* Server.test(BooksPlugin, booksServer(), {
      computer: 'mac',
    });
    const nas = yield* Server.test(
      BooksPlugin,
      booksServer([{ id: 'n1', title: 'Dune', read: false }], answering),
      { computer: 'nas' },
    );
    const transport = Transports.fake({
      computers,
      protocol: (computer) =>
        computer === 'mac'
          ? mac.protocol
          : computer === 'nas'
            ? nas.protocol
            : Layer.effectContext(Effect.die(`no Computer ${computer}`)),
    });
    const context = yield* Layer.build(
      kitLayer({
        account: 'test',
        collections: [Books],
        device: memoryDevice(),
        here: fakeHere(),
        host: fakeHost().layer,
      }).pipe(Layer.provideMerge(transport)),
    );
    const runtime = yield* Runtime.scoped(Shelves, {
      layer: Layer.succeedContext(context),
    });
    const rows = (computer: 'mac' | 'nas') => {
      const { value } = runtime.root.data[computer];
      return value._tag === 'Pending'
        ? null
        : (value.value ?? [])
            .map(({ id, title }) => ({ id, title }))
            .sort((a, b) => a.title.localeCompare(b.title));
    };
    const readOn = (computer: 'mac' | 'nas', id: string) => {
      const { value } = runtime.root.data[computer];
      return value._tag === 'Pending'
        ? null
        : (value.value ?? []).find((book) => book.id === id)?.read;
    };
    return { computers, context, runtime, rows, readOn };
  });

const world = worldWith();

describe('Plugin.collection', () => {
  it('keeps each Computer’s whole list apart', () =>
    live(
      Effect.gen(function* () {
        const { rows, runtime } = yield* world;
        yield* eventually(() => {
          expect(rows('nas')).toEqual([{ id: 'n1', title: 'Dune' }]);
          expect(rows('mac')).toEqual([]);
        });
        const computers = runtime.root.data.computers.value;
        expect(lastSeenOf(computers).map(({ id }) => id)).toEqual([
          'mac',
          'nas',
        ]);
      }),
    ));

  it('a change the Computer made succeeds, though this device could not store the answer', () =>
    live(
      Effect.gen(function* () {
        const { context, rows } = yield* world;
        yield* eventually(() => expect(rows('mac')).toEqual([]));
        const exit = yield* Effect.exit(
          AddBookUnkept.effect
            .run({ computer: 'mac', title: 'Emma' })
            .pipe(Effect.provideContext(context)),
        );
        expect(Exit.isSuccess(exit)).toBe(true);
        yield* eventually(() =>
          expect(rows('mac')?.map(({ title }) => title)).toEqual(['Emma']),
        );
      }),
    ));

  it('says at once which Computers have a list saved here, an empty one too', () =>
    live(
      Effect.gen(function* () {
        const { context, rows } = yield* world;
        yield* eventually(() => {
          expect(rows('mac')).toEqual([]);
          expect(rows('nas')).toHaveLength(1);
        });
        const saved = yield* Saved.pipe(
          Effect.flatMap(({ among }) =>
            Stream.runHead(among(['mac', 'never-read', 'nas'])),
          ),
          Effect.provide(context),
        );
        expect(saved).toEqual(Option.some(['mac', 'nas']));
      }),
    ));

  it('prunes a Computer gone from a fresh Session', () =>
    live(
      Effect.gen(function* () {
        const { computers, context, rows } = yield* world;
        yield* eventually(() => expect(rows('nas')).not.toBeNull());
        const listed = Effect.flatMap(ReplicaStorage, (storage) =>
          storage.list('computer'),
        ).pipe(Effect.provide(context));
        expect(yield* listed).toContain('computer/nas/books');
        yield* SubscriptionRef.set(computers, both.slice(0, 1));
        yield* Effect.promise(() =>
          vi.waitFor(async () =>
            expect(await Effect.runPromise(listed)).toEqual([
              'computer/mac/books',
            ]),
          ),
        );
      }),
    ));

  it('deletes the rows of a Collection the Plugin no longer lists, and nothing else', () =>
    live(
      Effect.gen(function* () {
        const { computers, context, rows } = yield* world;
        yield* eventually(() => expect(rows('nas')).not.toBeNull());
        const Films = Plugin.collection('films', {
          plugin: BooksPlugin,
          from: watchBooks,
        });
        const Drafts = Replica.collection('drafts', { schema: Book, id: 'id' });
        const book = { id: 'b1', title: 'Emma', read: false };
        yield* Effect.scoped(
          Effect.gen(function* () {
            yield* Films.effect.upsert({ computer: 'nas' }, [book]);
            yield* Drafts.effect.upsert([book]);
            yield* pick('nas');
          }).pipe(
            Effect.provide(Layer.mergeAll(Films.layer, Drafts.layer)),
            Effect.provide(context),
          ) as Effect.Effect<void, unknown>,
        );
        const listed = Effect.flatMap(ReplicaStorage, (storage) =>
          storage.list(''),
        ).pipe(Effect.provide(context));
        expect(yield* listed).toContain('computer/nas/films');
        yield* SubscriptionRef.set(computers, [...both]);
        yield* Effect.promise(() =>
          vi.waitFor(async () =>
            expect((await Effect.runPromise(listed)).toSorted()).toEqual([
              'computer/mac/books',
              'computer/nas/books',
              'computers',
              'drafts',
              'picked',
            ]),
          ),
        );
      }),
    ));

  it('still says a list is saved here after it was asked for again with nobody reading it', () =>
    live(
      Effect.gen(function* () {
        const { context, rows, runtime } = yield* world;
        yield* eventually(() => expect(rows('nas')).not.toBeNull());
        yield* Effect.promise(() => runtime.dispose());
        yield* BooksOn.effect
          .refresh({ computer: 'nas' })
          .pipe(Effect.provide(context));
        const saved = yield* Saved.pipe(
          Effect.flatMap(({ among }) => Stream.runHead(among(['nas']))),
          Effect.provide(context),
        );
        expect(saved).toEqual(Option.some(['nas']));
      }),
    ));
});

describe('a mutation over a Plugin’s Collection', () => {
  it('keeps what an action answers, and a removed row goes', () =>
    live(
      Effect.gen(function* () {
        const { context, rows } = yield* world;
        yield* eventually(() => expect(rows('nas')).not.toBeNull());
        const added = yield* AddBook.effect
          .run({ computer: 'nas', title: 'Emma' })
          .pipe(Effect.provide(context));
        expect(added.title).toBe('Emma');
        yield* eventually(() =>
          expect(rows('nas')).toEqual([
            { id: 'n1', title: 'Dune' },
            { id: added.id, title: 'Emma' },
          ]),
        );
        yield* eventually(() =>
          expect(rows('nas')?.filter(({ title }) => title === 'Emma')).toEqual([
            { id: added.id, title: 'Emma' },
          ]),
        );
        yield* RemoveBook.effect
          .run({ computer: 'nas', id: 'n1' })
          .pipe(Effect.provide(context));
        yield* eventually(() =>
          expect(rows('nas')).toEqual([{ id: added.id, title: 'Emma' }]),
        );
      }),
    ));

  it('keeps a row the live list brought while an answer was on its way', () =>
    live(
      Effect.gen(function* () {
        const answering = yield* Deferred.make<void>();
        const { context, readOn } = yield* worldWith(answering);
        yield* eventually(() => expect(readOn('nas', 'n1')).toBe(false));
        const marking = yield* Effect.forkScoped(
          MarkRead.effect
            .run({ computer: 'nas', id: 'n1' })
            .pipe(Effect.provide(context)),
        );
        yield* eventually(() => expect(readOn('nas', 'n1')).toBe(true));
        yield* Deferred.succeed(answering, undefined);
        yield* Fiber.join(marking);
        yield* Effect.sleep('50 millis');
        expect(readOn('nas', 'n1')).toBe(true);
      }),
    ));

  it('rolls its Optimistic Changes back when the action fails', () =>
    live(
      Effect.gen(function* () {
        const { context, rows } = yield* world;
        yield* eventually(() => expect(rows('nas')).not.toBeNull());
        const failed = yield* Effect.exit(
          RemoveBook.effect
            .run({ computer: 'nas', id: 'n2' })
            .pipe(Effect.provide(context)),
        );
        expect(failed).toEqual(Exit.fail(new NoSuchBook({ id: 'n2' })));
        yield* eventually(() =>
          expect(rows('nas')).toEqual([{ id: 'n1', title: 'Dune' }]),
        );
      }),
    ));
});

describe('Plugin.layer', () => {
  it('gives an App the kit in memory: the Computers, and the one picked', () =>
    live(
      Effect.gen(function* () {
        const context = yield* Layer.build(
          Plugin.layer({
            transport: Transports.fake({
              computers: both,
              protocol: () => Layer.effectContext(Effect.die('no Computer')),
            }),
          }),
        );
        const Pick = Actor.define('Pick', {
          requires: Replica.requires(Computers, Picked),
          data: {
            computers: Computers.data,
            picked: Picked.data,
          },
        }).build({
          data: {
            computers: Computers.read(() => ({})),
            picked: Picked.read(() => ({})),
          },
        });
        const runtime = yield* Runtime.scoped(Pick, {
          layer: Layer.succeedContext(context),
        });
        yield* eventually(() =>
          expect(
            lastSeenOf(runtime.root.data.computers.value).map(
              ({ name, online }) => [name, online],
            ),
          ).toEqual([
            ['Mac', true],
            ['NAS', true],
          ]),
        );
        expect(pickedOf(runtime.root.data.picked.value)).toBeNull();
        yield* pick('nas').pipe(Effect.provide(context));
        yield* eventually(() =>
          expect(pickedOf(runtime.root.data.picked.value)).toBe('nas'),
        );
      }),
    ));
});
