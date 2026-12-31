import { Duration, Effect, Exit, Layer, Schema, Stream } from 'effect';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import {
  ReplicaStorage,
  ReplicaStorageError,
} from '../../../../contract/index.js';
import { Replica } from '../../../../index.js';
import { writes } from '../../../tables/index.js';
import { ReplicaMemory } from '../../../../storage/memory.js';
import { Todos, eventually, live, run } from '../../tests/fixtures.js';
import {
  Chats,
  Profile,
  makeMutations,
  makeServer,
  messageIn,
  offline,
  openTab,
  refused,
  statuses,
  todosIn,
  until,
} from './fixtures.js';
import type { Server, Tab } from './fixtures.js';

const at = { account: 'a1' };

const setup = () => {
  const server = makeServer();
  const made = makeMutations(server);
  const all = [made.Create, made.Rename, made.Remove];
  return {
    ...made,
    server,
    all,
    memory: ReplicaMemory.shared(),
    outbox: Replica.outbox(all),
  };
};

const keys = (server: Server) => server.sent.map(({ key }) => key);

const titles = (view: {
  readonly toArray: ReadonlyArray<{
    readonly id: string;
    readonly title: string;
  }>;
}) => Object.fromEntries(view.toArray.map(({ id, title }) => [id, title]));

const listed = (tab: Tab, app: ReturnType<typeof setup>) =>
  tab.use(Replica.transactions(app.all).effect.snapshot);

const empty = (tab: Tab, app: ReturnType<typeof setup>) =>
  until(Effect.map(listed(tab, app), (list) => list.length === 0));

const settledAs = (
  tab: Tab,
  app: ReturnType<typeof setup>,
  expected: ReadonlyArray<string>,
) =>
  until(
    Effect.map(
      statuses(tab, app.all),
      (now) => JSON.stringify(now) === JSON.stringify(expected),
    ),
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a queued mutation', () => {
  it('ends once it is saved, shows its change, and leaves when the backend has it', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        app.server.answer = () => Effect.never;
        const tab = yield* openTab(app.memory.layer(), app.outbox);
        const view = yield* todosIn(tab);
        yield* tab.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* eventually(() => {
          expect(view.toArray).toMatchObject([
            { id: 't1', title: 'one', $sync: { status: 'pending' } },
          ]);
          expect(keys(app.server)).toEqual(['t1:one']);
        });
        yield* settledAs(tab, app, ['Create pending']);
        yield* tab.close;

        app.server.answer = () => Effect.void;
        const next = yield* openTab(app.memory.layer(), app.outbox);
        const after = yield* todosIn(next);
        yield* empty(next, app);
        yield* eventually(() =>
          expect(after.toArray).toMatchObject([
            { id: 't1', title: 'one', $sync: { status: 'synced' } },
          ]),
        );
      }),
    ));

  it('is still shown, and is sent, after a reload', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        app.server.answer = () => offline;
        const tab = yield* openTab(app.memory.layer(), app.outbox);
        yield* tab.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* tab.use(app.Rename.effect.run({ id: 't1', title: 'two' }));
        yield* tab.close;

        const next = yield* openTab(app.memory.layer(), app.outbox);
        const view = yield* todosIn(next);
        yield* eventually(() => expect(titles(view)).toEqual({ t1: 'two' }));
        app.server.answer = () => Effect.void;
        yield* next.use(app.Create.effect.run({ id: 't2', title: 'new' }));
        yield* empty(next, app);
        expect(keys(app.server).slice(-3)).toEqual(
          expect.arrayContaining(['t1:one', 't1:two', 't2:new']),
        );
        expect(titles(view)).toEqual({ t1: 'two', t2: 'new' });
      }),
    ));

  it('is sent after the one before it in its line, and not held by another line', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        let first = () => {};
        const held = new Promise<void>((done) => (first = done));
        app.server.answer = ({ key }) =>
          key === 'a:1' ? Effect.promise(() => held) : Effect.void;
        const tab = yield* openTab(app.memory.layer(), app.outbox);
        yield* tab.use(app.Create.effect.run({ id: 'a', title: '1' }));
        yield* tab.use(app.Rename.effect.run({ id: 'a', title: '2' }));
        yield* tab.use(app.Create.effect.run({ id: 'b', title: '1' }));
        yield* settledAs(tab, app, ['Create pending', 'Rename queued']);
        expect(keys(app.server)).toEqual(['a:1', 'b:1']);
        first();
        yield* empty(tab, app);
        expect(keys(app.server)).toEqual(['a:1', 'b:1', 'a:2']);
      }),
    ));

  it('that cannot reach the backend is sent again with the same id after the wait', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        app.server.answer = () =>
          app.server.sent.length < 3 ? offline : Effect.void;
        const tab = yield* openTab(
          app.memory.layer(),
          app.outbox,
          Duration.millis(1),
        );
        yield* tab.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* empty(tab, app);
        expect(app.server.sent).toHaveLength(3);
        expect(new Set(app.server.sent.map(({ id }) => id)).size).toBe(1);
      }),
    ));

  it('is sent at once when the device is online again', () =>
    run(
      Effect.gen(function* () {
        const page = new EventTarget();
        vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
        vi.stubGlobal(
          'removeEventListener',
          page.removeEventListener.bind(page),
        );
        const app = setup();
        app.server.answer = () => offline;
        const tab = yield* openTab(app.memory.layer(), app.outbox);
        yield* tab.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* eventually(() =>
          expect(app.server.sent.length).toBeGreaterThan(0),
        );
        yield* settledAs(tab, app, ['Create queued']);
        app.server.answer = () => Effect.void;
        page.dispatchEvent(new Event('online'));
        yield* empty(tab, app);
      }),
    ));

  it('that the backend refuses is undone, kept as failed, and lets the next one go', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        app.server.answer = ({ name }) =>
          name === 'Rename' ? refused : Effect.void;
        const tab = yield* openTab(app.memory.layer(), app.outbox);
        const view = yield* todosIn(tab);
        yield* tab.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* tab.use(app.Rename.effect.run({ id: 't1', title: 'two' }));
        yield* settledAs(tab, app, ['Rename failed']);
        yield* eventually(() => expect(titles(view)).toEqual({ t1: 'one' }));
        yield* tab.use(app.Remove.effect.run({ id: 't1' }));
        yield* settledAs(tab, app, ['Rename failed']);
        yield* eventually(() => expect(titles(view)).toEqual({}));
        yield* tab.close;

        const next = yield* openTab(app.memory.layer(), app.outbox);
        yield* settledAs(next, app, ['Rename failed']);
        expect((yield* listed(next, app))[0]!.error).toEqual({
          _tag: 'ReplicaMutationError',
          message: 'Refused',
        });
        expect(keys(app.server)).toEqual(['t1:one', 't1:two', 't1']);
      }),
    ));

  it('that failed is sent again by retry with its id', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        app.server.answer = () => refused;
        const tab = yield* openTab(app.memory.layer(), app.outbox);
        yield* tab.use(app.Create.effect.run({ id: 't1', title: 'bad' }));
        yield* settledAs(tab, app, ['Create failed']);
        const { id } = (yield* listed(tab, app))[0]!;
        const other = yield* Effect.exit(tab.use(app.Rename.effect.retry(id)));
        expect(Exit.isFailure(other)).toBe(true);
        expect(app.server.sent).toHaveLength(1);
        app.server.answer = () => Effect.void;
        yield* tab.use(Replica.transactions([app.Create]).effect.retry(id));
        yield* empty(tab, app);
        const [first, second] = app.server.sent;
        expect(second).toEqual(first);
      }),
    ));

  it('is dropped by dismiss while queued, and not while it is being sent', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        app.server.answer = () => Effect.never;
        const tab = yield* openTab(app.memory.layer(), app.outbox);
        const view = yield* todosIn(tab);
        yield* tab.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* tab.use(app.Rename.effect.run({ id: 't1', title: 'two' }));
        yield* settledAs(tab, app, ['Create pending', 'Rename queued']);
        for (const { id } of yield* listed(tab, app))
          yield* tab.use(Replica.transactions(app.all).effect.dismiss(id));
        expect(yield* statuses(tab, app.all)).toEqual(['Create pending']);
        yield* eventually(() => expect(titles(view)).toEqual({ t1: 'one' }));
      }),
    ));

  it('that failed is dropped by dismiss, on disk too', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        app.server.answer = () => refused;
        const tab = yield* openTab(app.memory.layer(), app.outbox);
        yield* tab.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* settledAs(tab, app, ['Create failed']);
        yield* tab.use(
          app.Create.effect.dismiss((yield* listed(tab, app))[0]!.id),
        );
        expect(yield* statuses(tab, app.all)).toEqual([]);
        yield* tab.close;
        const next = yield* openTab(app.memory.layer(), app.outbox);
        yield* next.use(app.Rename.effect.run({ id: 'x', title: 'x' }));
        yield* settledAs(next, app, ['Rename failed']);
      }),
    ));

  it('whose tab closed while it was sent is sent again with the same id', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        app.server.answer = () => Effect.never;
        const tab = yield* openTab(app.memory.layer(), app.outbox);
        yield* tab.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* eventually(() => expect(app.server.sent).toHaveLength(1));
        yield* tab.close;
        app.server.answer = () => Effect.void;
        const next = yield* openTab(app.memory.layer(), app.outbox);
        yield* eventually(() => expect(app.server.sent).toHaveLength(2));
        yield* empty(next, app);
        expect(app.server.sent[1]!.id).toBe(app.server.sent[0]!.id);
      }),
    ));

  it('that threw a defect is failed, not lost, and the line goes on', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        app.server.answer = ({ name }) =>
          name === 'Create' ? Effect.die(new Error('bug')) : Effect.void;
        const tab = yield* openTab(app.memory.layer(), app.outbox);
        yield* tab.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* tab.use(app.Rename.effect.run({ id: 't1', title: 'two' }));
        yield* eventually(() =>
          expect(keys(app.server)).toEqual(['t1:one', 't1:two']),
        );
        yield* settledAs(tab, app, ['Create failed']);
      }),
    ));
});

describe('what an earlier version saved', () => {
  const saved = (id: string, status: string, order: number) => ({
    id,
    value: {
      id,
      mutation: 'Create',
      queue: `todo/${id}`,
      args: { id, title: status },
      status,
      error:
        status === 'failed'
          ? { _tag: 'ReplicaMutationError', message: 'no' }
          : null,
      attempts: 1,
      createdAt: order,
      order,
    },
  });

  const outboxTable = Effect.flatMap(ReplicaStorage, (storage) =>
    storage.open({ path: '$outbox', shape: '1', indexes: [] }),
  );

  const seeded = (
    app: ReturnType<typeof setup>,
    put: ReadonlyArray<ReturnType<typeof saved>>,
  ) =>
    Effect.gen(function* () {
      const seed = yield* openTab(app.memory.layer(), Layer.empty);
      yield* seed.use(
        Effect.flatMap(outboxTable, (table) =>
          table.write({ put, remove: [], meta: {} }),
        ),
      );
      yield* seed.close;
    });

  it('is still read: what waits is sent, what landed is not sent again', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        yield* seeded(app, [
          saved('a', 'landed', 1),
          saved('b', 'pending', 2),
          saved('c', 'queued', 3),
          saved('d', 'failed', 4),
        ]);
        const tab = yield* openTab(app.memory.layer(), app.outbox);
        yield* settledAs(tab, app, ['Create failed']);
        expect(app.server.sent.map(({ id }) => id).sort()).toEqual(['b', 'c']);
      }),
    ));

  it('is left as it is when this version does not have the mutation', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        const put = [saved('a', 'landed', 1), saved('a2', 'pending', 2)];
        yield* seeded(app, put);
        const tab = yield* openTab(
          app.memory.layer(),
          Replica.outbox([app.Rename]),
        );
        for (const id of ['a', 'a2'])
          yield* tab.use(app.Rename.effect.run({ id, title: 'x' }));
        yield* eventually(() => expect(app.server.sent).toHaveLength(2));
        yield* empty(tab, app);
        const table = yield* tab.use(outboxTable);
        expect(yield* table.read()).toEqual(put);
      }),
    ));
});

describe('several tabs', () => {
  it('show a change made in one of them, and send it once', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        let answer = () => {};
        const held = new Promise<void>((done) => (answer = done));
        app.server.answer = () => Effect.promise(() => held);
        const one = yield* openTab(app.memory.layer(), app.outbox);
        const two = yield* openTab(app.memory.layer(), app.outbox);
        const view = yield* todosIn(two);
        yield* one.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* eventually(() => expect(titles(view)).toEqual({ t1: 'one' }));
        yield* settledAs(two, app, ['Create pending']);
        answer();
        yield* empty(one, app);
        yield* empty(two, app);
        yield* eventually(() =>
          expect(view.toArray).toMatchObject([{ $sync: { status: 'synced' } }]),
        );
        expect(app.server.sent).toHaveLength(1);
      }),
    ));

  it('hand a line over when the one sending it closes', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        app.server.answer = () => Effect.never;
        const one = yield* openTab(app.memory.layer(), app.outbox);
        yield* one.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* eventually(() => expect(app.server.sent).toHaveLength(1));
        const two = yield* openTab(app.memory.layer(), app.outbox);
        yield* settledAs(two, app, ['Create pending']);
        app.server.answer = () => Effect.void;
        yield* one.close;
        yield* empty(two, app);
        expect(app.server.sent).toHaveLength(2);
      }),
    ));

  it('keep the order changes were saved in, also when one has not heard of the other', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        app.server.answer = () => offline;
        const one = yield* openTab(app.memory.layer(), app.outbox);
        const two = yield* openTab(
          Layer.effect(
            ReplicaStorage,
            Effect.map(ReplicaStorage, (storage) => ({
              ...storage,
              open: (spec) =>
                Effect.map(storage.open(spec), (table) => ({
                  ...table,
                  changes: Stream.never,
                })),
            })),
          ).pipe(Layer.provide(app.memory.layer())),
          app.outbox,
        );
        const now = vi.spyOn(Date, 'now');
        now.mockReturnValue(2000);
        yield* one.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        now.mockReturnValue(1000);
        yield* two.use(app.Rename.effect.run({ id: 't1', title: 'two' }));
        now.mockRestore();
        yield* one.close;
        yield* two.close;
        app.server.sent.length = 0;
        app.server.answer = () => Effect.void;
        const next = yield* openTab(app.memory.layer(), app.outbox);
        yield* eventually(() => expect(app.server.sent).toHaveLength(2));
        yield* empty(next, app);
        expect(keys(app.server)).toEqual(['t1:one', 't1:two']);
      }),
    ));

  it('show a change over all that was saved before it, also while it is being saved', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        let release = () => {};
        const held = new Promise<void>((done) => (release = done));
        app.server.answer = () => offline;
        const one = yield* openTab(app.memory.layer(), app.outbox);
        const two = yield* openTab(
          Layer.effect(
            ReplicaStorage,
            Effect.map(ReplicaStorage, (storage) => ({
              ...storage,
              open: (spec) =>
                Effect.map(storage.open(spec), (table) => ({
                  ...table,
                  changes: Stream.never,
                  write: (batch) =>
                    spec.path === '$outbox'
                      ? Effect.andThen(
                          Effect.promise(() => held),
                          table.write(batch),
                        )
                      : table.write(batch),
                })),
            })),
          ).pipe(Layer.provide(app.memory.layer())),
          app.outbox,
        );
        const view = yield* todosIn(two);
        yield* one.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* one.use(app.Rename.effect.run({ id: 't1', title: 'two' }));
        yield* Effect.forkChild(
          two.use(app.Rename.effect.run({ id: 't1', title: 'three' })),
        );
        yield* until(Effect.map(listed(two, app), (list) => list.length === 3));
        const shown = titles(view);
        release();
        expect(shown).toEqual({ t1: 'three' });
      }),
    ));

  it('keep every change when they save at the same moment', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        app.server.answer = () => offline;
        const one = yield* openTab(app.memory.layer(), app.outbox);
        const two = yield* openTab(app.memory.layer(), app.outbox);
        yield* Effect.all(
          [1, 2, 3, 4, 5, 6].map((n) =>
            (n % 2 === 0 ? one : two).use(
              app.Create.effect.run({ id: `t${n}`, title: 'x' }),
            ),
          ),
          { concurrency: 'unbounded' },
        );
        yield* until(
          Effect.map(
            Effect.all([listed(one, app), listed(two, app)]),
            ([left, right]) => left.length === 6 && right.length === 6,
          ),
        );
      }),
    ));
});

describe('a new version of the app', () => {
  const versioned = (fields: Schema.Struct.Fields) => {
    const sent: Array<unknown> = [];
    const Save = Replica.mutation('Save', {
      queue: () => 'saves',
      requires: { todos: Todos },
      args: Schema.Struct(fields) as unknown as Schema.Codec<any>,
      optimistic: () => {},
      run: (args) =>
        Effect.suspend(() => {
          sent.push(args);
          return sent.length > 1 || 'old' in fields ? offline : Effect.void;
        }),
    });
    return { Save, sent };
  };

  it('keeps what it cannot read until it is dropped', () =>
    run(
      Effect.gen(function* () {
        const memory = ReplicaMemory.shared();
        const before = versioned({ old: Schema.String });
        const tab = yield* openTab(
          memory.layer(),
          Replica.outbox([before.Save]),
        );
        yield* tab.use(before.Save.effect.run({ old: 'x' }));
        yield* eventually(() => expect(before.sent.length).toBeGreaterThan(0));
        yield* tab.close;

        const after = versioned({ fresh: Schema.String });
        const next = yield* openTab(
          memory.layer(),
          Replica.outbox([after.Save]),
        );
        const snapshot = next.use(after.Save.transactions.effect.snapshot);
        yield* until(Effect.map(snapshot, (list) => list.length === 1));
        const [tx] = yield* snapshot;
        expect(tx).toMatchObject({ status: 'unreadable', args: { old: 'x' } });
        expect(after.sent).toEqual([]);
        const exit = yield* Effect.exit(
          next.use(after.Save.effect.retry(tx!.id)),
        );
        expect(messageIn(exit)).toContain('no longer fit');
        yield* next.use(after.Save.effect.dismiss(tx!.id));
        yield* until(Effect.map(snapshot, (list) => list.length === 0));
        expect(after.sent).toEqual([]);
      }),
    ));

  it('decodes saved args with a field that has a default', () =>
    run(
      Effect.gen(function* () {
        const memory = ReplicaMemory.shared();
        const before = versioned({ old: Schema.String });
        const tab = yield* openTab(
          memory.layer(),
          Replica.outbox([before.Save]),
        );
        yield* tab.use(before.Save.effect.run({ old: 'x' }));
        yield* tab.close;
        const after = versioned({
          old: Schema.String,
          size: Schema.Number.pipe(
            Schema.withDecodingDefaultKey(Effect.succeed(3)),
          ),
        });
        yield* openTab(memory.layer(), Replica.outbox([after.Save]));
        yield* eventually(() =>
          expect(after.sent[0]).toEqual({ old: 'x', size: 3 }),
        );
      }),
    ));

  it('leaves the change of a mutation it does not have on disk', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        app.server.answer = () => offline;
        const tab = yield* openTab(app.memory.layer(), app.outbox);
        yield* tab.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* tab.close;
        const without = yield* openTab(
          app.memory.layer(),
          Replica.outbox([app.Rename]),
        );
        yield* without.use(app.Rename.effect.run({ id: 't1', title: 'two' }));
        yield* settledAs(without, app, ['Rename queued']);
        yield* without.close;
        app.server.answer = () => Effect.void;
        const before = app.server.sent.length;
        const back = yield* openTab(app.memory.layer(), app.outbox);
        yield* eventually(() =>
          expect(keys(app.server).slice(before)).toEqual(['t1:one', 't1:two']),
        );
        yield* empty(back, app);
      }),
    ));
});

describe('what shows', () => {
  it('is right for a group, a Single and a nested list, over rows that arrive later', () =>
    run(
      Effect.gen(function* () {
        const Visit = Replica.mutation('Visit', {
          queue: () => 'visits',
          requires: { profile: Profile, chats: Chats },
          args: Schema.Struct({ line: Schema.String }),
          optimistic: ({ line }, { profile, chats }) => {
            profile.at(at).update((draft) => {
              draft.name = line;
            });
            chats.at(at).update('c1', (draft) => {
              draft.lines = [
                ...draft.lines.filter(({ id }) => id !== line),
                { id: line },
              ];
            });
          },
          run: () => offline,
        });
        const memory = ReplicaMemory.shared();
        const tab = yield* openTab(memory.layer(), Replica.outbox([Visit]));
        yield* tab.use(Visit.effect.run({ line: 'l2' }));
        const grouped = yield* tab.use(
          Effect.flatMap(Chats, (chats) =>
            live<{ readonly lines: ReadonlyArray<{ readonly id: string }> }>(
              chats.group(at),
            ),
          ),
        );
        const profile = yield* tab.use(
          Effect.flatMap(Profile, (one) =>
            live<{ readonly name: string }>(one.at(at)),
          ),
        );
        const chat = { id: 'c1', title: 'chat', lines: [{ id: 'l1' }] };
        yield* tab.use(Chats.effect.upsert(at, [chat]));
        yield* tab.use(
          Effect.flatMap(Profile, (one) =>
            writes.at(one.at(at)).confirms.upsert!({ name: 'a', visits: 1 }),
          ),
        );
        yield* eventually(() => {
          expect(grouped.toArray).toMatchObject([
            { title: 'chat', lines: [{ id: 'l1' }, { id: 'l2' }] },
          ]);
          expect(profile.toArray).toMatchObject([{ name: 'l2', visits: 1 }]);
        });
        yield* tab.use(
          Chats.effect.upsert(at, [
            { ...chat, title: 'renamed', lines: [{ id: 'l1' }, { id: 'l2' }] },
          ]),
        );
        yield* eventually(() =>
          expect(grouped.toArray).toMatchObject([
            { title: 'renamed', lines: [{ id: 'l1' }, { id: 'l2' }] },
          ]),
        );
        const [tx] = yield* tab.use(Visit.transactions.effect.snapshot);
        yield* tab.use(Visit.effect.dismiss(tx!.id));
        yield* tab.use(Chats.effect.upsert(at, [chat]));
        yield* eventually(() =>
          expect(grouped.toArray).toMatchObject([{ lines: [{ id: 'l1' }] }]),
        );
      }),
    ));
});

describe('when something around it goes wrong', () => {
  it('fails, and saves nothing, when it is in no outbox', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        const tab = yield* openTab(app.memory.layer(), Layer.empty);
        const exit = yield* Effect.exit(
          tab.use(app.Create.effect.run({ id: 't1', title: 'one' })),
        );
        expect(messageIn(exit)).toBe('Create is not in Replica.outbox');
        expect(app.server.sent).toEqual([]);
      }),
    ));

  it('fails, and saves nothing, when its optimistic or queue throws', () =>
    run(
      Effect.gen(function* () {
        const bad = (name: string, queue: () => string, apply: () => void) =>
          Replica.mutation(name, {
            queue,
            requires: { todos: Todos },
            args: Schema.Struct({}),
            optimistic: apply,
            run: () => Effect.void,
          });
        const boom = () => {
          throw new Error('boom');
        };
        const one = bad('One', boom, () => {});
        const two = bad('Two', () => 'x', boom);
        const tab = yield* openTab(
          ReplicaMemory.layer(),
          Replica.outbox([one, two]),
        );
        for (const mutation of [one, two]) {
          const exit = yield* Effect.exit(tab.use(mutation.effect.run({})));
          expect(messageIn(exit)).toBe('boom');
          expect(yield* tab.use(mutation.transactions.effect.snapshot)).toEqual(
            [],
          );
        }
      }),
    ));

  it('fails, sends nothing and is undone when the disk cannot keep it', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        const full = Layer.effect(
          ReplicaStorage,
          Effect.map(ReplicaStorage, (storage) => ({
            ...storage,
            open: (spec) =>
              spec.path === '$outbox'
                ? Effect.fail(new ReplicaStorageError({ message: 'full' }))
                : storage.open(spec),
          })),
        ).pipe(Layer.provide(app.memory.layer()));
        const tab = yield* openTab(full, app.outbox);
        const view = yield* todosIn(tab);
        const exit = yield* Effect.exit(
          tab.use(app.Create.effect.run({ id: 't1', title: 'one' })),
        );
        expect(messageIn(exit)).toBe('full');
        expect(app.server.sent).toEqual([]);
        yield* eventually(() => expect(titles(view)).toEqual({}));
        yield* empty(tab, app);
      }),
    ));

  it('is forgotten when the whole Replica is cleared, and the next one still works', () =>
    run(
      Effect.gen(function* () {
        const app = setup();
        app.server.answer = () => offline;
        const tab = yield* openTab(app.memory.layer(), app.outbox);
        yield* tab.use(app.Create.effect.run({ id: 't1', title: 'one' }));
        yield* settledAs(tab, app, ['Create queued']);
        yield* tab.use(Replica.root().effect.clear());
        yield* empty(tab, app);
        const before = app.server.sent.length;
        app.server.answer = () => Effect.void;
        yield* tab.use(app.Create.effect.run({ id: 't2', title: 'two' }));
        yield* empty(tab, app);
        expect(keys(app.server).slice(before)).toEqual(['t2:two']);
      }),
    ));

  it('is saved once when its commit throws', () =>
    run(
      Effect.gen(function* () {
        let sent = 0;
        const Save = Replica.mutation('Save', {
          queue: () => 'saves',
          requires: { todos: Todos },
          args: Schema.Struct({}),
          optimistic: () => {},
          run: () => Effect.sync(() => void sent++),
          commit: () => {
            throw new Error('commit');
          },
        });
        const tab = yield* openTab(
          ReplicaMemory.layer(),
          Replica.outbox([Save]),
        );
        yield* tab.use(Save.effect.run({}));
        yield* until(
          Effect.map(
            tab.use(Save.transactions.effect.snapshot),
            (list) => list.length === 0 && sent > 0,
          ),
        );
        expect(sent).toBe(1);
      }),
    ));
});

it('gives its statuses and args their types', () => {
  const app = setup();
  type Tx = Effect.Success<
    typeof app.Create.transactions.effect.snapshot
  >[number];
  expectTypeOf<Tx['status']>().toEqualTypeOf<
    'queued' | 'pending' | 'failed' | 'unreadable'
  >();
  expectTypeOf<
    Extract<Tx, { status: 'queued' | 'pending' | 'failed' }>['args']
  >().toEqualTypeOf<{ readonly id: string; readonly title: string }>();
  expect(Layer.isLayer(app.outbox)).toBe(true);
});
