import { Duration, Effect, Fiber, Layer, Schema, SchemaGetter } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  ReplicaStorage,
  ReplicaStorageError,
} from '../../../../contract/index.js';
import { Replica, Sync } from '../../../../index.js';
import { ReplicaMemory } from '../../../../storage/memory.js';
import { Todos, eventually, live, run } from '../../tests/fixtures.js';
import {
  makeMutations,
  makeServer,
  messageIn,
  offline,
  openTab,
  refused,
  statuses,
  until,
} from './fixtures.js';

const Row = Schema.Struct({ id: Schema.String, title: Schema.String });
type Row = typeof Row.Type;

const failing = (
  layer: Layer.Layer<ReplicaStorage>,
  change: (
    storage: typeof ReplicaStorage.Service,
  ) => Partial<typeof ReplicaStorage.Service>,
) =>
  Layer.effect(
    ReplicaStorage,
    Effect.map(ReplicaStorage, (storage) => ({
      ...storage,
      ...change(storage),
    })),
  ).pipe(Layer.provide(layer));

const noDisk = new ReplicaStorageError({ message: 'no disk' });

const onlyJson = failing(ReplicaMemory.layer(), (real) => ({
  open: (spec) =>
    Effect.map(real.open(spec), (table) => ({
      ...table,
      write: (batch) =>
        Effect.suspend(() =>
          table.write({
            ...batch,
            put: batch.put.map(({ id, value }) => ({
              id,
              value: JSON.parse(JSON.stringify(value)),
            })),
          }),
        ),
    })),
}));

const remote = (commit?: 'refresh' | 'throw') => {
  const rows: Array<Row> = [];
  const state = { reads: 0, slow: false, sent: 0 };
  const Notes = Replica.collection('notes', {
    schema: Row,
    id: 'id',
    sync: () =>
      Sync.snapshot<Row>({
        fetch: () =>
          Effect.suspend(() => {
            state.reads += 1;
            return state.slow ? Effect.never : Effect.succeed([...rows]);
          }),
      }),
  });
  const options = {
    queue: () => 'notes',
    requires: { notes: Notes },
    args: Row,
    optimistic: (row: Row, { notes }: any) => notes.at().insert(row),
    run: (row: Row) =>
      Effect.sync(() => {
        state.sent += 1;
        rows.push(row);
      }),
  };
  const Add = Replica.mutation(
    'Add',
    commit === undefined
      ? options
      : {
          ...options,
          commit: (_result: void, _row: Row, { notes }: any) => {
            if (commit === 'throw') throw new Error('commit');
            notes.at().refresh();
          },
        },
  );
  const layer = Replica.outbox([Add]).pipe(Layer.provideMerge(Notes.layer));
  const notes = Effect.flatMap(Notes, (found) => live<Row>(found.at()));
  return { state, rows, Add, layer, notes };
};

it.each(['refresh', 'throw'] as const)(
  'a change whose commit is a %s stays on the screen of another tab',
  (commit) =>
    run(
      Effect.gen(function* () {
        const { Add, layer, notes, state } = remote(commit);
        const memory = ReplicaMemory.shared();
        const sender = yield* openTab(memory.layer(), layer);
        const viewer = yield* openTab(memory.layer(), layer);
        const view = yield* viewer.use(notes);
        yield* eventually(() => expect(state.reads).toBeGreaterThan(0));
        yield* sender.use(Add.effect.run({ id: 'n1', title: 'one' }));
        yield* eventually(() =>
          expect(view.toArray).toMatchObject([
            { id: 'n1', $sync: { status: 'synced' } },
          ]),
        );
        expect(state.sent).toBe(1);
      }),
    ),
);

it('is failed, and lets the next one go, when its error cannot be encoded', () =>
  run(
    Effect.gen(function* () {
      const sent: Array<string> = [];
      const Bad = Schema.Struct({
        code: Schema.Number.pipe(
          Schema.decodeTo(Schema.Number, {
            decode: SchemaGetter.passthrough(),
            encode: SchemaGetter.forbidden(() => 'decode only'),
          }),
        ),
      });
      const Save = Replica.mutation('Save', {
        queue: () => 'saves',
        requires: { todos: Todos },
        args: Schema.Struct({ name: Schema.String }),
        error: Bad,
        optimistic: () => {},
        run: ({ name }) =>
          Effect.suspend(() => {
            sent.push(name);
            return name === 'a' ? Effect.fail({ code: 1 }) : Effect.void;
          }),
      });
      const tab = yield* openTab(ReplicaMemory.layer(), Replica.outbox([Save]));
      yield* tab.use(Save.effect.run({ name: 'a' }));
      yield* tab.use(Save.effect.run({ name: 'b' }));
      yield* eventually(() => expect(sent).toEqual(['a', 'b']));
      const list = yield* tab.use(Save.transactions.effect.snapshot);
      expect(list[0]).toMatchObject({ status: 'failed', args: { name: 'a' } });
    }),
  ));

describe('a change with no commit', () => {
  it('stays on the screen of a tab when another tab sends it', () =>
    run(
      Effect.gen(function* () {
        const { Add, layer, notes, state } = remote();
        const memory = ReplicaMemory.shared();
        const sender = yield* openTab(memory.layer(), layer);
        const viewer = yield* openTab(memory.layer(), layer);
        const view = yield* viewer.use(notes);
        yield* eventually(() => expect(state.reads).toBe(1));
        yield* sender.use(Add.effect.run({ id: 'n1', title: 'one' }));
        yield* eventually(() =>
          expect(view.toArray).toMatchObject([
            { id: 'n1', $sync: { status: 'synced' } },
          ]),
        );
        expect(state.sent).toBe(1);
      }),
    ));

  it('is read again, not sent again, when its tab closed before the rows came', () =>
    run(
      Effect.gen(function* () {
        const { Add, layer, notes, state } = remote();
        const memory = ReplicaMemory.shared();
        const one = yield* openTab(memory.layer(), layer);
        const two = yield* openTab(memory.layer(), layer);
        yield* one.use(notes);
        const view = yield* two.use(notes);
        yield* eventually(() => expect(state.reads).toBeGreaterThan(0));
        const reads = state.reads;
        state.slow = true;
        yield* one.use(Add.effect.run({ id: 'n1', title: 'one' }));
        yield* eventually(() => expect(state.reads).toBeGreaterThan(reads));
        state.slow = false;
        yield* one.close;
        yield* eventually(() =>
          expect(view.toArray).toMatchObject([
            { id: 'n1', $sync: { status: 'synced' } },
          ]),
        );
        expect(state.sent).toBe(1);
      }),
    ));
});

describe('a disk that fails', () => {
  it.each(['open', 'read'] as const)(
    'on its first %s is opened again, and what was saved is sent',
    (fails) =>
      run(
        Effect.gen(function* () {
          const server = makeServer();
          const app = makeMutations(server);
          const outbox = Replica.outbox([app.Create]);
          const memory = ReplicaMemory.shared();
          server.answer = () => offline;
          const before = yield* openTab(memory.layer(), outbox);
          yield* before.use(app.Create.effect.run({ id: 't1', title: 'one' }));
          yield* before.close;
          server.sent.length = 0;
          server.answer = () => Effect.void;
          let opens = 0;
          yield* openTab(
            failing(memory.layer(), (storage) => ({
              open: (spec) =>
                spec.path !== '$outbox' || opens++ > 0
                  ? storage.open(spec)
                  : fails === 'open'
                    ? Effect.fail(noDisk)
                    : Effect.map(storage.open(spec), (table) => ({
                        ...table,
                        read: () => Effect.fail(noDisk),
                      })),
            })),
            outbox,
            Duration.millis(1),
          );
          yield* eventually(() =>
            expect(server.sent.map(({ key }) => key)).toEqual(['t1:one']),
          );
        }),
      ),
  );

  it('to keep an error still marks the change failed, and lets the next one go', () =>
    run(
      Effect.gen(function* () {
        const server = makeServer();
        server.answer = ({ name }) =>
          name === 'Create' ? refused : Effect.void;
        const app = makeMutations(server);
        const isRefusal = (value: unknown) =>
          JSON.stringify(value).includes('Refused');
        const storage = failing(ReplicaMemory.layer(), (real) => ({
          open: (spec) =>
            Effect.map(real.open(spec), (table) => ({
              ...table,
              write: (batch) =>
                batch.put.some(({ value }) => isRefusal(value))
                  ? Effect.fail(noDisk)
                  : table.write(batch),
            })),
        }));
        const all = [app.Create, app.Rename];
        const tab = yield* openTab(
          storage,
          Replica.outbox(all),
          Duration.millis(1),
        );
        yield* tab.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* tab.use(app.Rename.effect.run({ id: 't1', title: 'two' }));
        yield* eventually(() =>
          expect(server.sent.map(({ key }) => key)).toEqual([
            't1:one',
            't1:two',
          ]),
        );
        expect((yield* statuses(tab, all))[0]).toBe('Create failed');
      }),
    ));

  it.each(['failed', 'landed'] as const)(
    'to keep that a change %s keeps trying, and does not send it again',
    (status) =>
      run(
        Effect.gen(function* () {
          const server = makeServer();
          server.answer = () => (status === 'failed' ? refused : Effect.void);
          const { Create } = makeMutations(server);
          let refusals = 0;
          const storage = failing(ReplicaMemory.layer(), (real) => ({
            open: (spec) =>
              Effect.map(real.open(spec), (table) => ({
                ...table,
                write: (batch) => {
                  const isOutcome =
                    batch.remove.length > 0 ||
                    batch.put.some(
                      ({ value }) => (value as any).status === status,
                    );
                  if (spec.path !== '$outbox' || !isOutcome || refusals >= 4)
                    return table.write(batch);
                  refusals += 1;
                  return Effect.fail(noDisk);
                },
              })),
          }));
          const tab = yield* openTab(
            storage,
            Replica.outbox([Create]),
            Duration.millis(1),
          );
          yield* tab.use(Create.effect.run({ id: 't1', title: 'one' }));
          yield* eventually(() => expect(refusals).toBe(4));
          yield* until(
            Effect.map(
              statuses(tab, [Create]),
              (list) =>
                list.join() === (status === 'failed' ? 'Create failed' : ''),
            ),
          );
          expect(server.sent).toHaveLength(1);
        }),
      ),
  );
});

it('is read again by another tab, also when the disk first refuses that it landed', () =>
  run(
    Effect.gen(function* () {
      const { Add, layer, notes, state } = remote('refresh');
      const memory = ReplicaMemory.shared();
      let refusals = 0;
      const sender = yield* openTab(
        failing(memory.layer(), (real) => ({
          open: (spec) =>
            Effect.map(real.open(spec), (table) => ({
              ...table,
              write: (batch) =>
                refusals === 0 &&
                batch.put.some(
                  ({ value }) => (value as any).status === 'landed',
                )
                  ? Effect.suspend(() => {
                      refusals += 1;
                      return Effect.fail(noDisk);
                    })
                  : table.write(batch),
            })),
        })),
        layer,
        Duration.millis(1),
      );
      const viewer = yield* openTab(memory.layer(), layer);
      const view = yield* viewer.use(notes);
      yield* eventually(() => expect(state.reads).toBeGreaterThan(0));
      yield* sender.use(Add.effect.run({ id: 'n1', title: 'one' }));
      yield* eventually(() =>
        expect(view.toArray).toMatchObject([
          { id: 'n1', $sync: { status: 'synced' } },
        ]),
      );
      expect(refusals).toBe(1);
      expect(state.sent).toBe(1);
    }),
  ));

it('is dropped, not sent, when everything is cleared before it is saved', () =>
  run(
    Effect.gen(function* () {
      const server = makeServer();
      const { Create } = makeMutations(server);
      let release = () => {};
      let isWaiting = false;
      const held = new Promise<void>((done) => (release = done));
      const storage = failing(ReplicaMemory.layer(), (real) => ({
        lock: (name, use) =>
          name === '$outbox/change' && !isWaiting
            ? Effect.andThen(
                Effect.promise(() => {
                  isWaiting = true;
                  return held;
                }),
                real.lock(name, use),
              )
            : real.lock(name, use),
      }));
      const tab = yield* openTab(storage, Replica.outbox([Create]));
      const saving = yield* Effect.forkChild(
        Effect.exit(tab.use(Create.effect.run({ id: 't1', title: 'one' }))),
      );
      yield* eventually(() => expect(isWaiting).toBe(true));
      yield* tab.use(Replica.root().effect.clear());
      yield* Effect.promise(() => new Promise((done) => setTimeout(done, 20)));
      release();
      const exit = yield* Fiber.join(saving);
      expect(messageIn(exit)).toContain('cleared');
      expect(yield* statuses(tab, [Create])).toEqual([]);
      expect(server.sent).toEqual([]);
    }),
  ));

it('is failed when its error is one JSON cannot hold', () =>
  run(
    Effect.gen(function* () {
      const Save = Replica.mutation('Save', {
        queue: () => 'saves',
        requires: { todos: Todos },
        args: Schema.Struct({ name: Schema.String }),
        error: Schema.Struct({ size: Schema.Any }),
        optimistic: () => {},
        run: () => Effect.fail({ size: 1n }),
      });
      const tab = yield* openTab(onlyJson, Replica.outbox([Save]));
      yield* tab.use(Save.effect.run({ name: 'a' }));
      yield* until(
        Effect.map(
          tab.use(Save.transactions.effect.snapshot),
          ([tx]) => tx?.status === 'failed',
        ),
      );
    }),
  ));

it('keeps args and errors that are not JSON on a disk that only keeps JSON', () =>
  run(
    Effect.gen(function* () {
      const sent: Array<Date> = [];
      const Save = Replica.mutation('Save', {
        queue: () => 'saves',
        requires: { todos: Todos },
        args: Schema.Struct({ at: Schema.Date }),
        error: Schema.Struct({ size: Schema.BigInt }),
        optimistic: () => {},
        run: ({ at }) =>
          Effect.suspend(() => {
            sent.push(at);
            return Effect.fail({ size: 1n });
          }),
      });
      const tab = yield* openTab(onlyJson, Replica.outbox([Save]));
      const at = new Date(1000);
      yield* tab.use(Save.effect.run({ at }));
      const snapshot = tab.use(Save.transactions.effect.snapshot);
      yield* until(Effect.map(snapshot, ([tx]) => tx?.status === 'failed'));
      expect(sent).toEqual([at]);
      expect((yield* snapshot)[0]).toMatchObject({
        args: { at },
        error: { size: 1n },
      });
    }),
  ));

it('is not put back by an answer that comes after a clear', () =>
  run(
    Effect.gen(function* () {
      const server = makeServer();
      let answer = () => {};
      const held = new Promise<void>((done) => (answer = done));
      server.answer = ({ key }) =>
        key === 't1:one' ? Effect.promise(() => held) : Effect.void;
      const { Create } = makeMutations(server);
      const tab = yield* openTab(
        ReplicaMemory.layer(),
        Replica.outbox([Create]),
      );
      const view = yield* tab.use(
        Effect.flatMap(Todos, (todos) =>
          live<Row>(todos.at({ account: 'a1' })),
        ),
      );
      yield* tab.use(Create.effect.run({ id: 't1', title: 'one' }));
      yield* eventually(() => expect(server.sent).toHaveLength(1));
      yield* tab.use(Replica.root().effect.clear());
      yield* eventually(() => expect(view.toArray).toEqual([]));
      answer();
      yield* tab.use(Create.effect.run({ id: 't2', title: 'two' }));
      yield* eventually(() =>
        expect(view.toArray).toMatchObject([
          { id: 't2', $sync: { status: 'synced' } },
        ]),
      );
      expect(view.toArray).toHaveLength(1);
    }),
  ));
