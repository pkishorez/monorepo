import 'fake-indexeddb/auto';
import { testOrigin } from '@kestack/std-toolkit/db/sqlite/opfs/testing';
import { Effect, Layer, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import type { ReplicaStorage } from '../../../contract/index.js';
import { Replica, Sync } from '../../../index.js';
import { ReplicaIdb } from '../../../storage/idb.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import { ReplicaOpfs } from '../../../storage/opfs.js';
import { buildIn, eventually, live, mount, run } from './fixtures.js';

type Browser = () => Layer.Layer<ReplicaStorage>;

const drivers: Record<string, () => Browser> = {
  memory: () => {
    const shared = ReplicaMemory.shared();
    return () => shared.layer();
  },
  idb: () => {
    const prefix = `shape-${Math.random()}`;
    return () => ReplicaIdb.layer({ prefix });
  },
  opfs: () => {
    const origin = testOrigin();
    return () =>
      ReplicaOpfs.layer({ prefix: 'shape', pool: origin.open().pool });
  },
};

const Before = Schema.Struct({ id: Schema.String, at: Schema.Number });

const After = Schema.Struct({
  id: Schema.String,
  at: Schema.Number,
  note: Schema.optional(Schema.String),
});

type Row = typeof Before.Type;

type Shape = typeof Before | typeof After;

const backend = (count: number) => {
  const rows: Array<Row> = Array.from({ length: count }, (_, at) => ({
    id: `t${at + 1}`,
    at: at + 1,
  }));
  let down = false;
  const ask = <A>(answer: () => A) =>
    Effect.suspend(() =>
      down ? Effect.fail(new Error('down')) : Effect.succeed(answer()),
    );
  const after = (row: Row | null) =>
    ask(() => rows.filter(({ at }) => at > (row?.at ?? 0)).slice(0, 2));
  const before = (row: Row | null) =>
    ask(() => rows.filter(({ at }) => at < (row?.at ?? Infinity)).slice(-2));
  return {
    ids: () => rows.map(({ id }) => id),
    add: () =>
      void rows.push({ id: `t${rows.length + 1}`, at: rows.length + 1 }),
    stop: () => void (down = true),
    all: () => ask(() => [...rows]),
    after,
    before,
  };
};

type Backend = ReturnType<typeof backend>;

const strategies = {
  snapshot: (from: Backend) => Sync.snapshot<Row>({ fetch: from.all }),
  oldToNew: (from: Backend) =>
    Sync.oldToNew<Row>({ fetch: ({ after }) => from.after(after) }),
  newToOld: (from: Backend) =>
    Sync.newToOld<Row>({
      fetchNewer: ({ after }) => from.after(after),
      fetchOlder: ({ before }) => from.before(before),
      initialPages: 2,
    }),
};

const tasksOf = (
  schema: Shape,
  from: Backend,
  strategy: keyof typeof strategies,
) =>
  Replica.collection('tasks', {
    schema: schema as typeof Before,
    id: 'id',
    version: (row) => row.at,
    sync: () => strategies[strategy](from),
  });

const open = (
  tab: Browser,
  schema: Shape,
  from: Backend,
  strategy: keyof typeof strategies,
) =>
  Effect.gen(function* () {
    const Tasks = tasksOf(schema, from, strategy);
    const context = yield* buildIn(Tasks.layer.pipe(Layer.provide(tab())));
    return yield* Effect.gen(function* () {
      const tasks = (yield* Tasks).at({});
      const mounted = yield* mount(tasks);
      const query = yield* live<Row>(tasks);
      const shows = (ids: ReadonlyArray<string>) =>
        eventually(() =>
          expect(query.toArray.map(({ id }) => id).sort()).toEqual(ids),
        );
      return { ...mounted, shows };
    }).pipe(Effect.provideContext(context));
  }).pipe(Effect.orDie);

for (const [driver, browser] of Object.entries(drivers))
  describe(`a changed Schema, on ${driver}`, () => {
    for (const strategy of Object.keys(strategies) as Array<
      keyof typeof strategies
    >) {
      it(`${strategy}: changed and changed back, it holds every row again`, () =>
        run(
          Effect.gen(function* () {
            const tab = browser();
            const from = backend(3);
            for (const schema of [Before, After, Before, After])
              yield* Effect.scoped(
                Effect.flatMap(open(tab, schema, from, strategy), (tasks) =>
                  tasks.shows(from.ids()),
                ),
              );
          }),
        ));

      it(`${strategy}: two tabs open on two shapes each keep their own rows`, () =>
        run(
          Effect.gen(function* () {
            const tab = browser();
            const from = backend(3);
            yield* Effect.scoped(
              Effect.gen(function* () {
                const old = yield* open(tab, Before, from, strategy);
                yield* old.shows(from.ids());
                const next = yield* open(tab, After, from, strategy);
                yield* next.shows(from.ids());
                yield* old.shows(from.ids());
                from.add();
                yield* next.refresh;
                yield* next.shows(from.ids());
                yield* old.refresh;
                yield* old.shows(from.ids());
              }),
            );
            from.stop();
            yield* Effect.scoped(
              Effect.flatMap(open(tab, After, from, strategy), (tasks) =>
                tasks.shows(from.ids()),
              ),
            );
          }),
        ));
    }

    it('Single: changed and changed back, it holds its value again', () =>
      run(
        Effect.gen(function* () {
          const tab = browser();
          for (const schema of [Before, After, Before]) {
            const Newest = Replica.single('newest', {
              schema: schema as typeof Before,
              fetch: () => Effect.succeed({ id: 't1', at: 1 }),
              staleTime: '5 minutes',
            });
            const found = yield* Effect.scoped(
              Effect.flatMap(
                buildIn(Newest.layer.pipe(Layer.provide(tab()))),
                (context) =>
                  Newest.effect
                    .snapshot({})
                    .pipe(Effect.provideContext(context)),
              ),
            );
            expect(found).toMatchObject({
              _tag: 'Success',
              value: { id: 't1', at: 1 },
            });
          }
        }),
      ));
  });
