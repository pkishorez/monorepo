import {
  Deferred,
  Effect,
  Exit,
  Fiber,
  Layer,
  Schema,
  type Scope,
  SubscriptionRef,
} from 'effect';
import { Actor, Runtime } from '@kestack/kabuki';
import { Replica, Store } from '@kestack/std-toolkit/replica';
import { describe, expect, it, vi } from 'vitest';
import { Plugin as Server } from '../server/index.ts';
import { type Computer, Plugin, Transports } from '../ui/index.ts';
import { fakeHere } from '../ui/services/here/fake/index.ts';
import { kitLayer } from '../ui/store/kit.ts';
import {
  Computers,
  lastSeenOf,
  pick,
  Picked,
  pickedOf,
} from '../ui/shared/index.ts';
import { memoryDevice } from '../ui/store/tree/tree.ts';
import {
  addBook,
  BooksPlugin,
  booksServer,
  markRead,
  removeBook,
  watchBooks,
} from './books.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const eventually = (assertion: () => void) =>
  Effect.promise(() => vi.waitFor(assertion, { timeout: 3000, interval: 5 }));

const Books = Plugin.replica(BooksPlugin, { books: { from: watchBooks } });

const BooksOn = Replica.read('BooksOn', {
  uses: [Books],
  args: Schema.Struct({ computer: Schema.String }),
  query:
    ({ computer }) =>
    (q) =>
      q.from({ book: Books.at(computer).books }),
});

const AddBook = Plugin.mutation(Books, addBook, {
  into: 'books',
  optimistic: ({ computer, input, pending }) =>
    Books.at(computer).books.insert({
      id: pending,
      title: input.title,
      read: false,
    }),
});

const RemoveBook = Plugin.mutation(Books, removeBook, {
  into: 'books',
  optimistic: ({ computer, input }) =>
    Books.at(computer).books.delete(input.id),
  answer: ({ input }) => ({ removed: [input.id] }),
});

const AddBookUnkept = Plugin.mutation(Books, addBook, {
  into: 'books',
  answer: () => {
    throw new Error('this device is full');
  },
});

const MarkReadAnsweredEarly = Plugin.mutation(Books, markRead, {
  into: 'books',
  answer: ({ output }) => ({ put: [{ ...output, read: false }] }),
});

// @ts-expect-error its output is not a row: it says what it removes in `answer`
Plugin.mutation(Books, removeBook, { into: 'books' });

const Shelves = Actor.define('Shelves', {
  requires: [Books, Plugin.Connect],
  data: {
    mac: BooksOn.result,
    nas: BooksOn.result,
    computers: Computers.result,
  },
}).build({
  data: {
    mac: BooksOn.follow(() => ({ computer: 'mac' })),
    nas: BooksOn.follow(() => ({ computer: 'nas' })),
    computers: Computers.follow(() => ({})),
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
    const device = memoryDevice();
    const context = yield* Layer.build(
      kitLayer({
        account: 'test',
        replicas: [Books],
        device,
        here: fakeHere(),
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
    return { computers, context, device, runtime, rows, readOn };
  });

const world = worldWith();

describe('Plugin.replica', () => {
  it('keeps each Computer’s whole list in its own Instance', () =>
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
          AddBookUnkept({ computer: 'mac', input: { title: 'Emma' } }).pipe(
            Effect.provideContext(context),
          ),
        );
        expect(Exit.isSuccess(exit)).toBe(true);
        yield* eventually(() =>
          expect(rows('mac')?.map(({ title }) => title)).toEqual(['Emma']),
        );
      }),
    ));

  it('prunes a Computer gone from a fresh Session', () =>
    live(
      Effect.gen(function* () {
        const { computers, device, rows } = yield* world;
        yield* eventually(() => expect(rows('nas')).not.toBeNull());
        const listed = Effect.map(
          Effect.flatMap(Store, (store) => store.list),
          (instances) =>
            instances.map(({ replica, key }) => `${replica}·${key}`),
        ).pipe(Effect.provide(device.store('test')));
        expect(yield* listed).toContain('books·nas');
        yield* SubscriptionRef.set(computers, both.slice(0, 1));
        yield* eventually(() => {
          const names = Effect.runSync(listed);
          expect(names).not.toContain('books·nas');
          expect(names).toContain('connect·');
        });
      }),
    ));
});

describe('Plugin.mutation', () => {
  it('keeps what an action answers, and a removed row goes', () =>
    live(
      Effect.gen(function* () {
        const { context, rows } = yield* world;
        yield* eventually(() => expect(rows('nas')).not.toBeNull());
        const added = yield* AddBook({
          computer: 'nas',
          input: { title: 'Emma' },
        }).pipe(Effect.provide(context));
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
        yield* RemoveBook({ computer: 'nas', input: { id: 'n1' } }).pipe(
          Effect.provide(context),
        );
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
          MarkReadAnsweredEarly({ computer: 'nas', input: { id: 'n1' } }).pipe(
            Effect.provide(context),
          ),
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
          RemoveBook({ computer: 'nas', input: { id: 'n2' } }).pipe(
            Effect.provide(context),
          ),
        );
        expect(Exit.isFailure(failed)).toBe(true);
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
          requires: [Plugin.Connect],
          data: {
            computers: Computers.result,
            picked: Picked.result,
          },
        }).build({
          data: {
            computers: Computers.follow(() => ({})),
            picked: Picked.follow(() => ({})),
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
