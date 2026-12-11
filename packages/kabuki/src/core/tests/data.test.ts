import {
  Context,
  Effect,
  Fiber,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { TestClock } from 'effect/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Actor, History, Runtime, Snapshot } from '../public.ts';
import type { Address } from '../public.ts';
import type { Entry, SavedHistory } from '../types.ts';
import {
  fork,
  historyOf,
  line,
  run,
  scoped,
  seek,
  settle,
  start,
  stop,
  tagOf,
  tags,
  timed,
} from './fixtures.ts';

/* Data: what an Actor reads from outside, as Workers the Runtime owns. */

const Task = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  due: Schema.DateFromString,
});
type Task = typeof Task.Type;

const taskOf = (id: string): Task => ({
  id,
  title: `Task ${id}`,
  due: new Date(id.charCodeAt(0)),
});

/** Where values come from: whether the app is online, and each task, after 10 ms. */
class Remote extends Context.Service<
  Remote,
  {
    readonly online: SubscriptionRef.SubscriptionRef<boolean>;
    readonly task: (id: string) => Effect.Effect<Task>;
  }
>()('test/Remote') {}

/** The ids each task read asked for, in order. */
const asked: Array<string> = [];

const remote = Effect.gen(function* () {
  const online = yield* SubscriptionRef.make(true);
  const layer = Layer.succeed(Remote, {
    online,
    task: (id) =>
      Effect.sync(() => asked.push(id)).pipe(
        Effect.andThen(Effect.sleep('10 millis')),
        Effect.as(taskOf(id)),
      ),
  });
  return { online, layer };
});

const Panel = Actor.define('Panel', {
  requires: [Remote],
  model: { taskId: Schema.String, looks: Schema.Number },
  message: { Picked: { id: Schema.String }, Looked: {} },
  data: {
    online: { schema: Schema.Boolean, initial: true },
    task: { schema: Task },
  },
});

const PanelLive = Panel.build({
  init: () => ({ model: { taskId: 'a', looks: 0 } }),
  on: {
    Picked: ({ id }) => ({ model: { taskId: id } }),
    // An Update reads data beside the Model.
    Looked: (_, { model, data }) => ({
      model: { looks: model.looks + (data.task.status === 'ready' ? 1 : 0) },
    }),
  },
  data: {
    online: {
      read: ({ set }) =>
        Effect.gen(function* () {
          const { online } = yield* Remote;
          yield* Stream.runForEach(SubscriptionRef.changes(online), set);
        }),
    },
    task: {
      args: ({ model }) => ({ id: model.taskId }),
      read: ({ args, set }) =>
        Effect.gen(function* () {
          const remote = yield* Remote;
          yield* set(yield* remote.task(args.id));
        }),
    },
  },
});

const PANEL = 'Panel' as Address;

describe('Data', () => {
  afterEach(() => {
    asked.length = 0;
    vi.restoreAllMocks();
  });

  describe('is read as its status and value, worked out', () => {
    it('initial, holding the Shape’s `initial` or `null`, until a value is set', () =>
      run(
        Effect.gen(function* () {
          const { layer } = yield* remote;
          const app = yield* scoped(PanelLive, { layer, running: false });
          expect(app.root.data).toEqual({
            online: { status: 'initial', value: true },
            task: { status: 'initial', value: null },
          });
          // Nothing is kept: the Snapshot holds no data until a value is set.
          expect(app.snapshot.root).not.toHaveProperty('data');
        }),
      ));

    it('ready for the key it was set for, then changing, the previous value kept, once the args change', () => {
      const first = Snapshot.init(PanelLive);
      const set = Snapshot.next(PanelLive, first, {
        to: PANEL,
        data: { name: 'task', key: '{"id":"a"}', value: taskOf('a') },
        from: { kind: 'data', instance: PANEL, name: 'task' },
        at: 1,
      });
      expect(set.outcome).toBe('handled');
      expect(set.snapshot.root.data).toEqual({
        task: { key: '{"id":"a"}', value: taskOf('a') },
      });
      const ready = Runtime.make(PanelLive, {
        snapshot: set.snapshot,
        running: false,
        layer: Layer.empty as never,
      });
      expect(ready.root.data.task).toEqual({
        status: 'ready',
        value: taskOf('a'),
      });
      // An Update that changes the args makes it changing in the Snapshot it gives.
      const picked = Snapshot.next(PanelLive, set.snapshot, {
        to: PANEL,
        message: { _tag: 'Picked', id: 'b' } as { readonly _tag: string },
        from: { kind: 'outside' },
        at: 2,
      });
      const changing = Runtime.make(PanelLive, {
        snapshot: picked.snapshot,
        running: false,
        layer: Layer.empty as never,
      });
      expect(changing.root.data.task).toEqual({
        status: 'changing',
        value: taskOf('a'),
      });
      // A Change shows it, as an entry read differently.
      expect(
        Snapshot.changes(PanelLive, set.snapshot, picked.snapshot),
      ).toMatchObject([
        {
          _tag: 'Changed',
          address: PANEL,
          data: {
            task: {
              before: { status: 'ready', value: taskOf('a') },
              after: { status: 'changing', value: taskOf('a') },
            },
          },
        },
      ]);
      expect(Snapshot.changes(PanelLive, first, set.snapshot)).toMatchObject([
        {
          _tag: 'Changed',
          model: {},
          data: {
            task: {
              before: { status: 'initial', value: null },
              after: { status: 'ready', value: taskOf('a') },
            },
          },
        },
      ]);
    });

    it('keys a read by its args’ canonical JSON, whatever order their fields are in', () => {
      const Keyed = Actor.define('Keyed', {
        model: { a: Schema.Number, b: Schema.Number },
        data: { sum: { schema: Schema.Number } },
      }).build({
        init: () => ({ model: { a: 1, b: 2 } }),
        data: {
          sum: {
            args: ({ model }) => ({ b: model.b, a: model.a }),
            read: () => Effect.never,
          },
        },
      });
      const set = Snapshot.next(Keyed, Snapshot.init(Keyed), {
        to: 'Keyed' as Address,
        data: { name: 'sum', key: '{"a":1,"b":2}', value: 3 },
        from: { kind: 'data', instance: 'Keyed' as Address, name: 'sum' },
        at: 0,
      });
      const app = Runtime.make(Keyed, {
        snapshot: set.snapshot,
        running: false,
      });
      expect(app.root.data.sum).toEqual({ status: 'ready', value: 3 });
    });
  });

  describe('is read by its Build', () => {
    it('once, as a one-shot read, which lands as a Data entry with no Message', () =>
      timed(
        Effect.gen(function* () {
          const { layer } = yield* remote;
          const app = yield* scoped(PanelLive, { layer });
          expect(app.root.data.task.status).toBe('initial');
          expect(app.root.data.online).toEqual({
            status: 'ready',
            value: true,
          });
          expect(app.work().instances[PANEL]!.reads).toMatchObject([
            { name: 'online', key: '', status: 'running' },
            { name: 'task', key: '{"id":"a"}', status: 'running' },
          ]);
          yield* TestClock.adjust('10 millis');
          expect(app.root.data.task).toEqual({
            status: 'ready',
            value: taskOf('a'),
          });
          expect(tags(app)).toEqual(['data online', 'data task']);
          const set = line(app)[1]!;
          expect(set).toMatchObject({
            to: PANEL,
            data: { name: 'task', key: '{"id":"a"}', value: taskOf('a') },
            from: { kind: 'data', instance: PANEL, name: 'task' },
            at: 10,
          });
          expect(app.work().instances[PANEL]!.reads).toMatchObject([
            { name: 'online', status: 'running' },
            { name: 'task', status: 'finished' },
          ]);
          expect(app.work().settled).toBe(true);
        }),
      ));

    it('each time a value it follows changes, and adds nothing for a value already kept for the key', () =>
      timed(
        Effect.gen(function* () {
          const { layer, online } = yield* remote;
          const app = yield* scoped(PanelLive, { layer });
          yield* TestClock.adjust('10 millis');
          expect(tags(app)).toEqual(['data online', 'data task']);
          yield* SubscriptionRef.set(online, true);
          yield* settle;
          expect(tags(app)).toEqual(['data online', 'data task']);
          yield* SubscriptionRef.set(online, false);
          yield* settle;
          expect(app.root.data.online).toEqual({
            status: 'ready',
            value: false,
          });
          expect(tags(app)).toEqual([
            'data online',
            'data task',
            'data online',
          ]);
        }),
      ));

    it('again when its key changes, the previous value kept meanwhile, and leaves it alone while its key stays', () =>
      timed(
        Effect.gen(function* () {
          const { layer } = yield* remote;
          const app = yield* scoped(PanelLive, { layer });
          yield* TestClock.adjust('10 millis');
          app.root.send({ _tag: 'Looked' });
          // The Model changed, the args did not: the read is left alone.
          expect(asked).toEqual(['a']);
          expect(app.snapshot.root.model.looks).toBe(1);

          app.root.send({ _tag: 'Picked', id: 'b' });
          expect(app.root.data.task).toEqual({
            status: 'changing',
            value: taskOf('a'),
          });
          // Picked again before the answer: the answer for `b` never lands.
          yield* TestClock.adjust('5 millis');
          app.root.send({ _tag: 'Picked', id: 'c' });
          yield* TestClock.adjust('10 millis');
          expect(asked).toEqual(['a', 'b', 'c']);
          expect(app.root.data.task).toEqual({
            status: 'ready',
            value: taskOf('c'),
          });
          expect(tags(app)).toEqual([
            'data online',
            'data task',
            'Looked',
            'Picked',
            'Picked',
            'data task',
          ]);
        }),
      ));

    it('drops a value set once its read has stopped', () =>
      run(
        Effect.gen(function* () {
          const sets: Array<(value: string) => Effect.Effect<void>> = [];
          const Held = Actor.define('Held', {
            model: { id: Schema.String },
            message: { Picked: { id: Schema.String } },
            data: { name: { schema: Schema.String } },
          }).build({
            init: () => ({ model: { id: 'a' } }),
            on: { Picked: ({ id }) => ({ model: { id } }) },
            data: {
              name: {
                args: ({ model }) => model.id,
                read: ({ set }) =>
                  Effect.sync(() => sets.push(set)).pipe(
                    Effect.andThen(Effect.never),
                  ),
              },
            },
          });
          const app = yield* scoped(Held);
          app.root.send({ _tag: 'Picked', id: 'b' });
          expect(sets).toHaveLength(2);
          yield* sets[0]!('late');
          expect(tags(app)).toEqual(['Picked']);
          expect(app.root.data.name.status).toBe('initial');
          yield* sets[1]!('B');
          expect(app.root.data.name).toEqual({ status: 'ready', value: 'B' });
          yield* sets[0]!('late');
          expect(tags(app)).toEqual(['Picked', 'data name']);
        }),
      ));

    it('lands an answer given at once in the same drain as the Message that changed its key: one notify', () =>
      run(
        Effect.gen(function* () {
          const Cached = Actor.define('Cached', {
            model: { id: Schema.String },
            message: { Picked: { id: Schema.String } },
            data: { value: { schema: Schema.String } },
          }).build({
            init: () => ({ model: { id: 'a' } }),
            on: { Picked: ({ id }) => ({ model: { id } }) },
            data: {
              value: {
                args: ({ model }) => ({ id: model.id }),
                read: ({ args, set }) => set(`cached ${args.id}`),
              },
            },
          });
          const app = yield* scoped(Cached);
          // Started with the Runtime: there at once.
          expect(app.root.data.value).toEqual({
            status: 'ready',
            value: 'cached a',
          });
          const told: Array<ReadonlyArray<string>> = [];
          app.subscribe((entries: ReadonlyArray<Entry>) =>
            told.push(entries.map(tagOf)),
          );
          app.root.send({ _tag: 'Picked', id: 'b' });
          expect(told).toEqual([['Picked', 'data value']]);
          expect(app.root.data.value).toEqual({
            status: 'ready',
            value: 'cached b',
          });
        }),
      ));

    it('closes every read of an Instance that is gone', () =>
      run(
        Effect.gen(function* () {
          const closed: Array<string> = [];
          const Row = Actor.define('Row', {
            data: { live: { schema: Schema.Number } },
          }).build({
            data: {
              live: {
                read: () =>
                  Effect.addFinalizer(() =>
                    Effect.sync(() => closed.push('closed')),
                  ).pipe(Effect.andThen(Effect.never)),
              },
            },
          });
          const List = Actor.define('List', {
            model: { shown: Schema.Boolean },
            message: { Hid: {} },
          }).build({
            init: () => ({ model: { shown: true } }),
            on: { Hid: () => ({ model: { shown: false } }) },
            children: {
              row: Actor.child(Row, { while: ({ model }) => model.shown }),
            },
          });
          const app = yield* scoped(List);
          yield* settle;
          expect(app.work().instances['List/row#1']!.reads).toMatchObject([
            { name: 'live', status: 'running' },
          ]);
          app.root.send({ _tag: 'Hid' });
          yield* settle;
          expect(closed).toEqual(['closed']);
        }),
      ));
  });

  describe('starts again whenever the work does', () => {
    it('on a start after a stop, a kept value staying ready meanwhile', () =>
      timed(
        Effect.gen(function* () {
          const { layer } = yield* remote;
          const app = yield* scoped(PanelLive, { layer });
          yield* TestClock.adjust('10 millis');
          yield* stop(app);
          yield* start(app);
          expect(asked).toEqual(['a', 'a']);
          expect(app.root.data.task.status).toBe('ready');
          expect(app.work().instances[PANEL]!.reads).toMatchObject([
            { name: 'online', status: 'running' },
            { name: 'task', status: 'running' },
          ]);
          yield* TestClock.adjust('10 millis');
          // The same value again: nothing new.
          expect(tags(app)).toEqual(['data online', 'data task']);
        }),
      ));

    it('on a Fork, and on a Runtime made from a Snapshot', () =>
      timed(
        Effect.gen(function* () {
          const { layer } = yield* remote;
          const app = yield* scoped(PanelLive, { layer });
          yield* TestClock.adjust('10 millis');
          app.root.send({ _tag: 'Picked', id: 'b' });
          yield* TestClock.adjust('10 millis');
          expect(asked).toEqual(['a', 'b']);
          const [, readA] = line(app);
          yield* fork(app, readA!.id);
          expect(app.root.data.task).toEqual({
            status: 'ready',
            value: taskOf('a'),
          });
          expect(asked).toEqual(['a', 'b', 'a']);

          const again = yield* Runtime.scoped(PanelLive, {
            snapshot: app.snapshot,
            layer,
          });
          expect(again.root.data.task.status).toBe('ready');
          expect(asked).toEqual(['a', 'b', 'a', 'a']);
        }),
      ));
  });

  describe('is in the History', () => {
    it('so Replay and Seek give every value, and run no read', () =>
      timed(
        Effect.gen(function* () {
          const { layer, online } = yield* remote;
          const app = yield* scoped(PanelLive, { layer });
          yield* TestClock.adjust('10 millis');
          app.root.send({ _tag: 'Picked', id: 'b' });
          yield* SubscriptionRef.set(online, false);
          yield* TestClock.adjust('10 millis');
          const count = asked.length;
          const entries = line(app);
          expect(entries.map(tagOf)).toEqual([
            'data online',
            'data task',
            'Picked',
            'data online',
            'data task',
          ]);
          const read = (id: number | null) =>
            Runtime.make(PanelLive, {
              snapshot: seek(app, id),
              running: false,
              layer,
            }).root.data;
          expect(read(null)).toEqual({
            online: { status: 'initial', value: true },
            task: { status: 'initial', value: null },
          });
          expect(read(entries[1]!.id).task).toEqual({
            status: 'ready',
            value: taskOf('a'),
          });
          expect(read(entries[2]!.id).task.status).toBe('changing');
          expect(read(entries[3]!.id).online).toEqual({
            status: 'ready',
            value: false,
          });
          expect(History.snapshot(PanelLive, historyOf(app))).toEqual(
            app.snapshot,
          );
          expect(asked).toHaveLength(count);
        }),
      ));

    it('saved with each value as its Schema encodes it, and loaded again', () =>
      timed(
        Effect.gen(function* () {
          const { layer } = yield* remote;
          const app = yield* scoped(PanelLive, { layer });
          yield* TestClock.adjust('10 millis');
          const saved = JSON.parse(
            JSON.stringify(History.save(PanelLive, historyOf(app))),
          ) as SavedHistory;
          const [, set] = saved.entries;
          expect(set).toMatchObject({
            data: {
              name: 'task',
              value: { id: 'a', due: new Date(97).toISOString() },
            },
          });
          expect(saved.start.root).not.toHaveProperty('data');
          const loaded = History.load(PanelLive, saved);
          expect(History.snapshot(PanelLive, loaded)).toEqual(app.snapshot);
          // A Snapshot keeping data saves it encoded too.
          const kept = JSON.parse(
            JSON.stringify(Snapshot.save(PanelLive, app.snapshot)),
          );
          expect(kept.root.data.task).toEqual({
            key: '{"id":"a"}',
            value: {
              id: 'a',
              title: 'Task a',
              due: new Date(97).toISOString(),
            },
          });
          expect(Snapshot.load(PanelLive, kept)).toEqual(app.snapshot);
        }),
      ));

    it('refuses a History or Snapshot saved before data', () => {
      const saved = JSON.parse(
        JSON.stringify(
          History.save(PanelLive, History.init(Snapshot.init(PanelLive))),
        ),
      );
      delete saved.start.version;
      expect(() => History.load(PanelLive, saved)).toThrow(
        /saved before Instances kept data/,
      );
      expect(() => Snapshot.load(PanelLive, saved.start)).toThrow(
        /saved before Instances kept data/,
      );
    });

    it('refuses a value its Schema does not match, or a data entry the Actor does not declare', () => {
      const first = Snapshot.init(PanelLive);
      const from = { kind: 'data', instance: PANEL, name: 'task' } as const;
      expect(() =>
        Snapshot.next(PanelLive, first, {
          to: PANEL,
          data: { name: 'task', key: '', value: { id: 1 } },
          from,
          at: 0,
        }),
      ).toThrow(/does not match its Schema/);
      expect(() =>
        Snapshot.next(PanelLive, first, {
          to: PANEL,
          data: { name: 'nope', key: '', value: 1 },
          from,
          at: 0,
        }),
      ).toThrow(/declares no data "nope"/);
    });
  });

  it('reports a defect in a read as a Worker’s, its value left as it was', () =>
    run(
      Effect.gen(function* () {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const Broken = Actor.define('Broken', {
          data: {
            wrong: { schema: Schema.Number },
            dies: { schema: Schema.Number, initial: 0 },
          },
        }).build({
          data: {
            wrong: { read: ({ set }) => set('x' as never) },
            dies: { read: () => Effect.die(new Error('boom')) },
          },
        });
        const app = yield* scoped(Broken);
        yield* settle;
        expect(app.root.data).toEqual({
          wrong: { status: 'initial', value: null },
          dies: { status: 'initial', value: 0 },
        });
        expect(line(app)).toEqual([]);
        expect(app.work().instances['Broken']!.reads).toMatchObject([
          { name: 'wrong', status: 'failed' },
          { name: 'dies', status: 'failed' },
        ]);
        expect(app.work().failures).toMatchObject([
          { address: 'Broken', kind: 'data', name: 'wrong' },
          { address: 'Broken', kind: 'data', name: 'dies' },
        ]);
        expect(app.work().failures[0]!.failure).toMatch(
          /does not match its Schema/,
        );
        expect(error).toHaveBeenCalledTimes(2);
      }),
    ));

  it('is seen by Workers’ and Children’s Conditions, Operations, `self.get`, `until` and `try`', () =>
    run(
      Effect.gen(function* () {
        const door = yield* SubscriptionRef.make(false);
        const heard: Array<string> = [];
        const Inside = Actor.define('Inside', {}).build({});
        const Gate = Actor.define('Gate', {
          model: { counted: Schema.Number },
          message: { Count: {} },
          data: { open: { schema: Schema.Boolean, initial: false } },
          operations: { isOpen: { result: Schema.Boolean } },
        }).build({
          init: () => ({ model: { counted: 0 } }),
          on: {
            Count: (_, { data }) => ({
              model: { counted: data.open.value ? 1 : 0 },
            }),
          },
          data: {
            open: {
              read: ({ set }) =>
                Stream.runForEach(SubscriptionRef.changes(door), set),
            },
          },
          workers: {
            watch: {
              while: ({ data }) => data.open.value,
              run: (self) =>
                Effect.flatMap(self.get, ({ data }) =>
                  Effect.sync(() => heard.push(`open ${data.open.status}`)),
                ),
            },
          },
          children: {
            inside: Actor.child(Inside, {
              while: ({ data }) =>
                data.open.status === 'ready' && data.open.value,
            }),
          },
          operations: {
            isOpen: (self) =>
              Effect.map(self.get, ({ data }) => data.open.value),
          },
        });
        const app = yield* scoped(Gate);
        expect(app.root.children.inside).toBeUndefined();
        expect(yield* Effect.orDie(app.root.operations.isOpen())).toBe(false);
        const opened = yield* Effect.forkChild(
          Effect.orDie(app.root.until((gate) => gate.data.open.value)),
        );
        yield* SubscriptionRef.set(door, true);
        yield* settle;
        expect((yield* Fiber.join(opened)).data.open).toEqual({
          status: 'ready',
          value: true,
        });
        expect(app.root.children.inside).toBeDefined();
        expect(heard).toEqual(['open ready']);
        expect(yield* Effect.orDie(app.root.operations.isOpen())).toBe(true);
        expect(app.root.try({ _tag: 'Count' })).toMatchObject({
          _tag: 'Changes',
          model: { counted: 1 },
        });
      }),
    ));

  it('is listed in the Blueprint, at the top, with its Schemas', () => {
    const { blueprint } = PanelLive;
    expect(blueprint.top.reads).toEqual([
      { name: 'online', schema: Schema.Boolean, keyed: false },
      { name: 'task', schema: Task, keyed: true },
    ]);
    expect(blueprint.schemas.data).toEqual({
      online: { schema: Schema.Boolean, initial: true },
      task: { schema: Task },
    });
  });

  it('refuses a Build that reads an entry its Shape does not declare, or leaves one unread', () => {
    const Shape = Actor.define('Shaped', {
      data: { a: { schema: Schema.Number } },
    });
    expect(() => Shape.build({} as never)).toThrow(
      /data "a" is declared but not read/,
    );
    expect(() =>
      Shape.build({
        data: {
          a: { read: () => Effect.never },
          b: { read: () => Effect.never },
        },
      } as never),
    ).toThrow(/data "b" is read but not declared/);
  });
});
