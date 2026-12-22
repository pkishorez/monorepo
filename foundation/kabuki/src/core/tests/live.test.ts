import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Runtime, Snapshot } from '../public.ts';
import { Counter, line, run, scoped } from './fixtures.ts';

const List = Actor.define('List', {
  model: Schema.Struct({ ids: Schema.Array(Schema.String) }),
  message: Schema.TaggedUnion({ Added: { id: Schema.String } }),
}).build({
  init: () => ({ model: { ids: ['a', 'b'] } }),
  children: {
    rows: Actor.child(Counter, { each: ({ model }) => model.ids }),
  },
  on: {
    Added: ({ id }, { model }) => ({ model: { ids: [...model.ids, id] } }),
  },
});

const Strict = Actor.define('Strict', {
  model: Schema.Struct({ count: Schema.Number }),
  state: Schema.TaggedUnion({ Low: {}, High: {} }),
  message: Schema.TaggedUnion({ Bumped: {}, Broke: {} }),
}).build({
  init: () => ({ model: { count: 0 }, state: { _tag: 'Low' } }),
  children: { left: Actor.child(Counter) },
  on: {
    Bumped: (_, { model }) => ({
      model: { count: model.count + 1 },
      state: { _tag: 'High' },
    }),
    Broke: () => ({
      model: { count: 'many' } as never,
      state: { _tag: 'High' },
    }),
  },
});

describe('a live Instance', () => {
  it('keeps duplicate subscriptions independent before and after the first notification', () => {
    const { root } = Runtime.make(Counter);
    let count = 0;
    const hear = () => count++;
    const first = root.subscribe(hear);
    first();
    const second = root.subscribe(hear);
    first();
    root.send({ _tag: 'Bumped' });
    expect(count).toBe(1);
    const third = root.subscribe(hear);
    root.send({ _tag: 'Bumped' });
    expect(count).toBe(3);
    second();
    second();
    root.send({ _tag: 'Bumped' });
    expect(count).toBe(4);
    third();
    root.send({ _tag: 'Bumped' });
    expect(count).toBe(4);
  });

  it('visits listeners added during the first notification in subscription order', () => {
    const { root } = Runtime.make(Counter);
    const heard: string[] = [];
    const stop = root.subscribe(() => {
      heard.push('first');
      stop();
      root.subscribe(() => heard.push('second'));
    });
    root.send({ _tag: 'Bumped' });
    expect(heard).toEqual(['first', 'second']);
  });

  it('can have its `send` handed on alone', () => {
    const { root } = Runtime.make(List);
    const { send } = root;
    expect(send({ _tag: 'Added', id: 'c' })).toBe('handled');
    expect(root.model.ids).toEqual(['a', 'b', 'c']);
  });

  it('tells only its own subscribers of a Message it plays', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        const [a, b] = app.root.children.rows;
        const told: Array<string> = [];
        app.root.subscribe(() => told.push('List'));
        a!.subscribe(() => told.push('a'));
        b!.subscribe(() => told.push('b'));

        a!.send({ _tag: 'Bumped' });
        expect(told).toEqual(['a']);
        expect(a!.model).toEqual({ count: 1 });

        told.length = 0;
        app.root.send({ _tag: 'Added', id: 'c' });
        expect(told).toEqual(['List']);
        expect(app.root.children.rows[0]).toBe(a);
        expect(app.root.children.rows[1]).toBe(b);
      }),
    ));

  it('reads a Snapshot that keeps every Instance that did not change since it was last read', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        const first = app.snapshot;
        expect(app.snapshot).toBe(first);
        app.root.children.rows[1]!.send({ _tag: 'Bumped' });
        const second = app.snapshot;
        expect(second).not.toBe(first);
        expect(second.root).not.toBe(first.root);
        expect(second.root.children.rows[0]).toBe(first.root.children.rows[0]);
        expect(second.root.children.rows[1]).not.toBe(
          first.root.children.rows[1],
        );
        expect(app.snapshot).toBe(second);
      }),
    ));

  it('is left untouched by an Update that fails its check', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Strict);
        const root = app.root;
        const left = root.children.left;
        const before = app.snapshot;
        const told: Array<string> = [];
        root.subscribe(() => told.push('Strict'));
        const entries: Array<unknown> = [];
        app.subscribe((played) => entries.push(...played));

        expect(() => root.send({ _tag: 'Broke' })).toThrow(
          /does not match its Schema/,
        );
        expect(root.model).toEqual({ count: 0 });
        expect(root.state).toEqual({ _tag: 'Low' });
        expect(root.children.left).toBe(left);
        expect(left.stopped).toBe(false);
        expect(app.snapshot).toBe(before);
        expect(told).toEqual([]);
        expect(entries).toEqual([]);
        expect(line(app)).toHaveLength(0);

        expect(root.send({ _tag: 'Bumped' })).toBe('handled');
        expect(root.model).toEqual({ count: 1 });
        expect(root.state).toEqual({ _tag: 'High' });
      }),
    ));

  it('is left untouched by a Message played on a Snapshot Runtime that fails its check', () => {
    const replaying = Runtime.make(Strict, { mode: 'snapshot' });
    const before = replaying.snapshot;
    expect(() =>
      replaying.apply({
        to: before.root.path,
        message: { _tag: 'Broke' },
        from: { kind: 'outside' },
        at: 5,
      }),
    ).toThrow(/does not match its Schema/);
    expect(replaying.snapshot).toBe(before);
    expect(replaying.root.model).toEqual({ count: 0 });
  });
});

const Fragile = Actor.define('Fragile', {
  model: Schema.Struct({ count: Schema.Number }),
  message: Schema.TaggedUnion({ Bumped: {} }),
}).build({
  init: () => ({ model: { count: 0 } }),
  children: { left: Actor.child(Counter) },
  on: { Bumped: (_, { model }) => ({ model: { count: model.count + 1 } }) },
  workers: {
    watch: {
      while: ({ model }) => {
        if (model.count > 0) throw new Error('a condition that throws');
        return false;
      },
      run: () => Effect.void,
    },
  },
});

describe('a live Instance whose own work throws', () => {
  it('keeps and logs what the Message wrote, then throws to the sender', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Fragile);
        const left = app.root.children.left;
        expect(() => app.root.send({ _tag: 'Bumped' })).toThrow(
          'a condition that throws',
        );
        expect(app.root.model).toEqual({ count: 1 });
        expect(app.root.children.left).toBe(left);
        expect(app.snapshot.root.model).toEqual({ count: 1 });
        expect(line(app).map((entry) => entry.to)).toEqual(['Fragile']);
      }),
    ));
});

describe('restore', () => {
  it('refuses a Snapshot that does not fit, changing nothing and still running', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        const [a] = app.root.children.rows;
        a!.send({ _tag: 'Bumped' });
        const before = app.snapshot;
        const bad = {
          ...before,
          root: {
            ...before.root,
            children: {
              rows: [
                { ...before.root.children.rows[0]!, model: { count: 9 } },
                { ...before.root.children.rows[1]!, model: { count: 'x' } },
              ],
            },
          },
        } as never;
        yield* Effect.promise(() =>
          app.restore(bad).then(
            () => expect.unreachable(),
            (error: Error) => expect(error.message).toMatch(/cannot restore/),
          ),
        );
        expect(app.running).toBe(true);
        expect(a!.model).toEqual({ count: 1 });
        expect(app.snapshot).toBe(before);
        expect(a!.send({ _tag: 'Bumped' })).toBe('handled');
      }),
    ));

  it('shows in the Snapshot what a Child it brought in does next', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        app.root.send({ _tag: 'Added', id: 'c' });
        const three = app.snapshot;
        yield* Effect.promise(() => app.restore(Snapshot.init(List)));
        yield* Effect.promise(() => app.restore(three));
        expect(app.snapshot).toBe(three);
        app.root.children.rows[2]!.send({ _tag: 'Bumped' });
        expect(
          app.snapshot.root.children.rows.map(({ model }) => model.count),
        ).toEqual([0, 0, 1]);
      }),
    ));
});

const Shelf = Actor.define('Shelf', {
  model: Schema.Struct({
    ids: Schema.Array(Schema.String),
    title: Schema.String,
  }),
  state: Schema.TaggedUnion({ Open: {}, Shut: {} }),
  message: Schema.TaggedUnion({
    Renamed: { title: Schema.String },
    Toggled: {},
    Added: { id: Schema.String },
  }),
}).build({
  init: () => ({
    model: { ids: ['a', 'b'], title: '' },
    state: { _tag: 'Open' },
  }),
  children: { rows: Actor.child(Counter, { each: ({ model }) => model.ids }) },
  states: {
    Open: {
      children: {
        open: Actor.child(Counter, { each: ({ model }) => model.ids }),
      },
    },
    Shut: {
      children: {
        open: Actor.child(Counter, { each: ({ model }) => model.ids }),
      },
    },
  },
  on: {
    Renamed: ({ title }) => ({ model: { title } }),
    Toggled: (_, { state }) => ({
      state: { _tag: state._tag === 'Open' ? 'Shut' : 'Open' },
    }),
    Added: ({ id }, { model }) => ({ model: { ids: [...model.ids, id] } }),
  },
});

describe('a parent whose Children did not change', () => {
  it('keeps them as they are, and still follows new keys and new States', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Shelf);
        const rows = app.root.children.rows;
        const open = app.root.children.open;
        rows[0]!.send({ _tag: 'Bumped' });
        app.root.send({ _tag: 'Renamed', title: 'x' });
        app.root.send({ _tag: 'Renamed', title: 'y' });
        expect(app.root.children.rows).toBe(rows);
        expect(app.root.children.open).toBe(open);
        expect(rows[0]!.model).toEqual({ count: 1 });

        app.root.send({ _tag: 'Toggled' });
        expect(app.root.children.rows).toBe(rows);
        expect(app.root.children.open[0]).not.toBe(open[0]);
        expect(open[0]!.stopped).toBe(true);

        app.root.send({ _tag: 'Added', id: 'c' });
        expect(app.root.children.rows.map((row) => row.key)).toEqual([
          'a',
          'b',
          'c',
        ]);
        expect(app.root.children.rows[0]).toBe(rows[0]);
        expect(app.snapshot.root.children.rows[0]!.model).toEqual({ count: 1 });
      }),
    ));
});
