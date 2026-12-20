import { Effect, Option, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Actor, Runtime as RuntimeOf, Snapshot } from '../public.ts';
import type { Path, Runtime } from '../public.ts';
import { sameProps } from '../snapshot/index.ts';
import type { Entry, Instance } from '../types.ts';
import {
  applied,
  line,
  outcome,
  replayed,
  scoped,
  send,
  seek,
  tagOf,
} from './fixtures.ts';

const Cell = Actor.define('Cell', {
  props: Schema.Struct({ lit: Schema.Boolean }),
}).build({});

const Row = Actor.define('Row', {
  input: Schema.Struct({ text: Schema.String }),
  props: Schema.Struct({ selected: Schema.Boolean }),
  model: Schema.Struct({
    text: Schema.String,
    edits: Schema.Number,
    ticks: Schema.Number,
  }),
  message: Schema.TaggedUnion({ Edited: {}, Ticked: {} }),
}).build({
  init: ({ text }) => ({ model: { text, edits: 0, ticks: 0 } }),
  children: {
    cell: Actor.child(Cell, {
      props: ({ props }) => ({ lit: props.selected }),
    }),
  },
  on: {
    Edited: (_, { model, props }) =>
      props.selected ? { model: { ...model, edits: model.edits + 1 } } : {},
    Ticked: (_, { model }) => ({
      model: { ...model, ticks: model.ticks + 1 },
    }),
  },
  workers: {
    poll: {
      while: ({ props }) => props.selected,
      run: (self) =>
        Effect.forever(
          Effect.sleep('10 millis').pipe(
            Effect.andThen(self.send({ _tag: 'Ticked' })),
          ),
        ),
    },
  },
});

const List = Actor.define('List', {
  model: Schema.Struct({
    ids: Schema.Array(Schema.String),
    selected: Schema.String,
    title: Schema.String,
  }),
  message: Schema.TaggedUnion({
    Selected: { id: Schema.String },
    Retitled: { title: Schema.String },
  }),
}).build({
  init: () => ({ model: { ids: ['a', 'b', 'c'], selected: 'a', title: '' } }),
  children: {
    rows: Actor.child(Row, {
      each: ({ model }) => model.ids,
      input: (_, id) => ({ text: id }),
      props: ({ model }, id) => ({ selected: id === model.selected }),
    }),
  },
  on: {
    Selected: ({ id }, { model }) => ({ model: { ...model, selected: id } }),
    Retitled: ({ title }, { model }) => ({ model: { ...model, title } }),
  },
});

const row = (key: string) => `List/rows[${key}]` as Path;

const at = (app: Runtime<any>, path: string): Instance => {
  const instance = Snapshot.at(app.snapshot, path as Path);
  expect(instance, path).toBeDefined();
  return instance!;
};

const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(Effect.provide(TestClock.layer())),
  );

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Props', () => {
  it("hands each Child its Props, and the Child's Update reads them", () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        expect(at(app, row('a')).props).toEqual({ selected: true });
        expect(at(app, row('b')).props).toEqual({ selected: false });
        send(app, row('b'), { _tag: 'Edited' });
        send(app, row('a'), { _tag: 'Edited' });
        expect(at(app, row('b')).model).toMatchObject({ edits: 0 });
        expect(at(app, row('a')).model).toMatchObject({ edits: 1 });
      }),
    ));

  it('a change runs none of the Child’s rules, and keeps the Instance while they say the same', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        const [a, b, c] = ['a', 'b', 'c'].map((key) => at(app, row(key)));
        send(app, 'List', { _tag: 'Retitled', title: 'Mine' });
        expect(at(app, row('a'))).toBe(a);
        expect(at(app, row('b'))).toBe(b);

        send(app, 'List', { _tag: 'Selected', id: 'b' });
        expect(at(app, row('a')).props).toEqual({ selected: false });
        expect(at(app, row('b')).props).toEqual({ selected: true });
        expect(at(app, row('a')).model).toBe(a!.model);
        expect(at(app, row('b')).model).toBe(b!.model);
        expect(at(app, row('c'))).toBe(c);
        expect(at(app, row('a'))).not.toBe(a);
        expect(at(app, row('b'))).not.toBe(b);
        expect(line(app).map((entry) => tagOf(entry))).toEqual([
          'Retitled',
          'Selected',
        ]);
      }),
    ));

  it("flow on down through a Child's own invoke", () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        expect(at(app, `${row('b')}/cell`).props).toEqual({ lit: false });
        send(app, 'List', { _tag: 'Selected', id: 'b' });
        expect(at(app, `${row('b')}/cell`).props).toEqual({ lit: true });
        expect(at(app, `${row('a')}/cell`).props).toEqual({ lit: false });
      }),
    ));

  it('start and stop the Workers whose Condition reads them', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        const running = (key: string) =>
          app.at(row(key))!.workers.map(({ name }) => name);
        expect(running('a')).toEqual(['poll']);
        expect(running('b')).toEqual([]);
        send(app, 'List', { _tag: 'Selected', id: 'b' });
        expect(running('a')).toEqual([]);
        expect(running('b')).toEqual(['poll']);
        yield* TestClock.adjust('25 millis');
        expect(at(app, row('b')).model).toMatchObject({ ticks: 2 });
        expect(line(app).at(-1)!.from).toEqual({
          kind: 'worker',
          instance: row('b'),
          name: 'poll',
        });
      }),
    ));

  it('are worked out again by Replay, never kept in the log', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        send(app, 'List', { _tag: 'Selected', id: 'c' });
        send(app, row('c'), { _tag: 'Edited' });
        send(app, 'List', { _tag: 'Selected', id: 'a' });
        expect(replayed(app)).toEqual(app.snapshot);
        expect(JSON.stringify(line(app))).not.toContain('selected"');
      }),
    ));

  it('are checked against their Schema', () => {
    const Bad = Actor.define('Bad', {}).build({
      children: {
        row: Actor.child(Row, {
          input: () => ({ text: 'x' }),
          props: () => ({ selected: 'yes' as never }),
        }),
      },
    });
    expect(() => Snapshot.init(Bad)).toThrow(
      /Row: the Props of Bad\/row does not match its Schema/,
    );
  });
});

describe('Props of the root', () => {
  const given = { input: { text: 'a' }, props: { selected: false } };

  it('are given beside its Input, and handed down as a parent hands them', () => {
    const { root } = RuntimeOf.make(Row, given);
    expect(root.props).toEqual({ selected: false });
    expect(root.children.cell.props).toEqual({ lit: false });
    expect(root.workers).toEqual([]);
  });

  it('change from outside as a parent changes a Child’s, running none of its rules', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Row, given);
        const before = app.root.model;
        app.setProps({ selected: true });
        expect(app.root.props).toEqual({ selected: true });
        expect(app.root.model).toBe(before);
        expect(app.root.children.cell.props).toEqual({ lit: true });
        expect(app.root.workers.map(({ name }) => name)).toEqual(['poll']);
        send(app, 'Row', { _tag: 'Edited' });
        expect(app.root.model).toMatchObject({ edits: 1 });
        yield* TestClock.adjust('25 millis');
        expect(app.root.model).toMatchObject({ ticks: 2 });
        app.setProps({ selected: false });
        expect(app.root.workers).toEqual([]);
        expect(line(app).map((entry) => tagOf(entry))).toEqual([
          'Edited',
          'Ticked',
          'Ticked',
        ]);
      }),
    ));

  it('keep the Instance while they say the same, and tell whoever subscribes when they change', () => {
    const runtime = RuntimeOf.make(Row, given);
    const told: Array<number> = [];
    runtime.subscribe((entries) => told.push(entries.length));
    const first = runtime.snapshot;
    runtime.setProps({ selected: false });
    expect(runtime.snapshot).toBe(first);
    runtime.setProps({ selected: true });
    expect(runtime.snapshot.root.props).toEqual({ selected: true });
    expect(told).toEqual([0, 0]);
  });

  it('are given and changed in mode snapshot, as the same Instance code plays them', () => {
    const runtime = RuntimeOf.make(Row, { ...given, mode: 'snapshot' });
    const edited: Entry = {
      to: 'Row' as Path,
      message: { _tag: 'Edited' },
      from: { kind: 'outside' },
      at: 0,
    };
    runtime.apply(edited);
    expect(runtime.root.model).toMatchObject({ edits: 0 });
    runtime.setProps({ selected: true });
    expect(Snapshot.at(runtime.snapshot, 'Row/cell' as Path)!.props).toEqual({
      lit: true,
    });
    expect(Snapshot.workers(Row, runtime.snapshot, 'Row' as Path)).toEqual([
      { name: 'poll' },
    ]);
    runtime.apply(edited);
    expect(runtime.root.model).toMatchObject({ edits: 1 });
  });

  it('are checked against their Schema, changing nothing', () => {
    const runtime = RuntimeOf.make(Row, given);
    const before = runtime.snapshot;
    expect(() => runtime.setProps({ selected: 'yes' as never })).toThrow(
      /Row: the Props of Row does not match its Schema/,
    );
    expect(runtime.snapshot).toBe(before);
    expect(() =>
      RuntimeOf.make(Row, { input: { text: 'a' } } as never),
    ).toThrow(/the Props of Row/);
  });

  it('change nothing once the Runtime is let go', async () => {
    const runtime = RuntimeOf.make(Row, given);
    await runtime.dispose();
    runtime.setProps({ selected: true });
    expect(runtime.root.props).toEqual({ selected: false });
  });
});

describe('the log', () => {
  it('holds only the entry, from outside the tree unless a View says so', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        send(app, 'List', { _tag: 'Retitled', title: 'x' });
        send(
          app,
          row('a'),
          { _tag: 'Edited' },
          { kind: 'view', instance: row('a') },
        );
        expect(line(app)).toEqual([
          {
            to: 'List',
            message: { _tag: 'Retitled', title: 'x' },
            from: { kind: 'outside' },
            at: 0,
          },
          {
            to: row('a'),
            message: { _tag: 'Edited' },
            from: { kind: 'view', instance: row('a') },
            at: 0,
          },
        ]);
      }),
    ));

  it('says what came of each entry, worked out again from the log', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        send(app, 'List', { _tag: 'Retitled', title: 'x' });
        send(app, row('b'), { _tag: 'Edited' });
        send(app, 'List', { _tag: 'Selected', id: 'b' });
        expect(send(app, row('zzz'), { _tag: 'Edited' })).toBe('refused');
        expect(line(app).map((_, n) => outcome(app, n))).toEqual([
          'handled',
          'handled',
          'handled',
        ]);
        expect(
          applied(List, seek(app, 2), {
            to: row('zzz'),
            message: { _tag: 'Edited' },
            from: { kind: 'outside' },
            at: 0,
          }).outcome,
        ).toBe('dropped');
      }),
    ));

  it('Replay warns of a Message that no longer fits, once, and skips it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const entries: ReadonlyArray<Entry> = [
      {
        to: row('a'),
        message: { _tag: 'Renamed' },
        from: { kind: 'outside' },
        at: 0,
      },
      {
        to: row('a'),
        message: { _tag: 'Edited' },
        from: { kind: 'outside' },
        at: 0,
      },
    ];
    const snapshot = Snapshot.replay(List, Snapshot.init(List), entries);
    Snapshot.replay(List, Snapshot.init(List), entries.slice(0, 1));
    expect(Snapshot.at(snapshot, row('a'))!.model).toMatchObject({
      edits: 1,
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain('diverged at entry 0');
    expect(() => applied(List, Snapshot.init(List), entries[0]!)).toThrow(
      /does not match its Schema/,
    );
  });
});

export const types = () => [
  // @ts-expect-error a root that declares Props must be given them
  RuntimeOf.make(Row, { input: { text: 'a' } }),
  // @ts-expect-error its Props must be the ones its Actor declares
  RuntimeOf.make(Row, { input: { text: 'a' }, props: { selected: 'yes' } }),
  // @ts-expect-error in mode snapshot too
  RuntimeOf.make(Row, { input: { text: 'a' }, mode: 'snapshot' }),
  RuntimeOf.make(Row, {
    snapshot: RuntimeOf.make(Row, {
      input: { text: 'a' },
      props: { selected: true },
    }).snapshot,
  }),
  // @ts-expect-error a root with no Props takes none
  RuntimeOf.make(List, { props: { selected: true } }),
  (runtime: Runtime<typeof Row>) => {
    runtime.setProps({ selected: true });
    // @ts-expect-error Props are changed whole, as their Actor declares them
    runtime.setProps({ lit: true });
  },
  Actor.define('NeedsProps', {}).build({
    children: {
      rows: Actor.child(Row, {
        // @ts-expect-error a Child that declares Props must be handed them
        each: () => ['a'],
        input: () => ({ text: 'a' }),
      }),
    },
  }),
  Actor.define('WrongProps', {}).build({
    children: {
      // @ts-expect-error its Props must be the ones its Actor declares
      cell: Actor.child(Cell, { props: () => ({ lit: 'yes' }) }),
    },
  }),
  Actor.define('Reads', {
    props: Schema.Struct({ n: Schema.Number }),
    message: Schema.TaggedUnion({ Go: {} }),
  }).build({
    on: {
      // @ts-expect-error Props are read, never given back
      Go: (_, { props }) => ({ props: { n: props.n + 1 } }),
    },
  }),
];

describe('Props worked out again', () => {
  const given = [
    ['the same fields in another order', { b: 2, a: 1 }, true],
    ['another value', { a: 1, b: 3 }, false],
    ['a field more', { a: 1, b: 2, c: 3 }, false],
    ['a field less', { a: 1 }, false],
    ['a field undefined in place of one absent', { a: 1, c: undefined }, false],
  ] as const;
  it.each(given)('are compared by their fields: %s', (_, now, same) => {
    expect(sameProps({ a: 1, b: 2 }, now)).toBe(same);
  });

  it('are compared by value below their fields, and by their own equality', () => {
    expect(sameProps({ at: [1, { x: NaN }] }, { at: [1, { x: NaN }] })).toBe(
      true,
    );
    expect(sameProps({ at: [1] }, { at: [2] })).toBe(false);
    expect(sameProps({ of: Option.some(1) }, { of: Option.some(1) })).toBe(
      true,
    );
    expect(sameProps(Option.some(1), Option.some(2))).toBe(false);
  });
});

it('refuses a key Invoked twice by an Update, as it does at init', () => {
  const Kid = Actor.define('Kid', {}).build({});
  const Keys = Actor.define('Keys', {
    input: { keys: Schema.Array(Schema.String) },
    model: { keys: Schema.Array(Schema.String) },
    message: { Kept: { keys: Schema.Array(Schema.String) } },
  }).build({
    init: ({ keys }) => ({ model: { keys } }),
    on: { Kept: ({ keys }) => ({ model: { keys } }) },
    children: { kids: Actor.child(Kid, { each: ({ model }) => model.keys }) },
  });
  const twice = 'kids: key "a" is Invoked twice';
  expect(() =>
    RuntimeOf.make(Keys, { input: { keys: ['a', 'a'] }, running: false }),
  ).toThrow(twice);
  const runtime = RuntimeOf.make(Keys, { input: { keys: ['a', 'b'] } });
  for (const keys of [
    ['a', 'b', 'a'],
    ['c', 'a', 'a'],
  ])
    expect(() => runtime.root.send({ _tag: 'Kept', keys })).toThrow(twice);
  expect(runtime.root.children.kids.map(({ key }) => key)).toEqual(['a', 'b']);
});

describe('a Child for each row', () => {
  const Line = Actor.define('Line', {
    input: { text: Schema.String },
    props: { text: Schema.String, picked: Schema.Boolean },
    model: { first: Schema.String },
    emits: { Dropped: {} },
    message: { Drop: {} },
  }).build({
    init: ({ text }) => ({ model: { first: text } }),
    on: { Drop: () => ({ emit: { _tag: 'Dropped' } }) },
  });
  const RowOf = Schema.Struct({ id: Schema.String, text: Schema.String });
  const Sheet = Actor.define('Sheet', {
    model: { rows: Schema.Array(RowOf), picked: Schema.String },
    message: {
      Set: { rows: Schema.Array(RowOf) },
      Picked: { id: Schema.String },
      Removed: { id: Schema.String },
    },
  }).build({
    init: () => ({
      model: {
        rows: [
          { id: 'a', text: 'A' },
          { id: 'b', text: 'B' },
        ],
        picked: 'a',
      },
    }),
    children: {
      lines: Actor.child(Line, {
        each: ({ model }) => model.rows,
        key: (row) => row.id,
        input: ({ row }) => ({ text: row.text }),
        props: ({ model, row }) => ({
          text: row.text,
          picked: row.id === model.picked,
        }),
        emits: { Dropped: (_, id) => ({ _tag: 'Removed', id }) },
      }),
    },
    on: {
      Set: ({ rows }, { model }) => ({ model: { ...model, rows } }),
      Picked: ({ id }, { model }) => ({ model: { ...model, picked: id } }),
      Removed: ({ id }, { model }) => ({
        model: { ...model, rows: model.rows.filter((row) => row.id !== id) },
      }),
    },
  });
  const opened = () => {
    const { root } = RuntimeOf.make(Sheet);
    const shown = () =>
      root.children.lines.map(
        ({ key, model, props }) =>
          `${key}:${model.first}:${props.text}${props.picked ? '*' : ''}`,
      );
    return { root, shown };
  };

  it('is handed its own row, and what it takes from the rest of the Model', () => {
    const { root, shown } = opened();
    expect(shown()).toEqual(['a:A:A*', 'b:B:B']);
    root.send({ _tag: 'Picked', id: 'b' });
    expect(shown()).toEqual(['a:A:A', 'b:B:B*']);
  });

  it('is handed its row as it is now, whatever else moved, came or went', () => {
    const { root, shown } = opened();
    const [a, b] = root.children.lines;
    const set = (...rows: ReadonlyArray<typeof RowOf.Type>) =>
      root.send({ _tag: 'Set', rows });
    set({ id: 'a', text: 'A2' }, { id: 'b', text: 'B' });
    expect(shown()).toEqual(['a:A:A2*', 'b:B:B']);
    set(
      { id: 'b', text: 'B2' },
      { id: 'c', text: 'C' },
      { id: 'a', text: 'A3' },
    );
    expect(shown()).toEqual(['b:B:B2', 'c:C:C', 'a:A:A3*']);
    expect(root.children.lines[0]).toBe(b);
    expect(root.children.lines[2]).toBe(a);
    b!.send({ _tag: 'Drop' });
    expect(shown()).toEqual(['c:C:C', 'a:A:A3*']);
  });

  it('is Invoked once for a key, and says which is there twice', () => {
    const { root } = opened();
    const row = { id: 'a', text: 'A' };
    expect(() => root.send({ _tag: 'Set', rows: [row, row] })).toThrow(
      'key "a" is Invoked twice',
    );
  });
});

it('reads the keys of the same rows again for another State', () => {
  const Kid = Actor.define('Kid', {}).build({});
  const App = Actor.define('App', {
    model: {
      rows: Schema.Array(
        Schema.Struct({ one: Schema.String, two: Schema.String }),
      ),
      count: Schema.Number,
    },
    state: { One: {}, Two: {} },
    message: { Counted: {}, Turned: {} },
  }).build({
    init: () => ({
      model: { rows: [{ one: 'a', two: 'b' }], count: 0 },
      state: { _tag: 'One' },
    }),
    on: {
      Counted: (_, { model }) => ({ model: { count: model.count + 1 } }),
    },
    states: {
      One: {
        on: { Turned: () => ({ state: { _tag: 'Two' } }) },
        children: {
          kids: Actor.child(Kid, {
            each: ({ model }) => model.rows,
            key: (row) => row.one,
          }),
        },
      },
      Two: {
        children: {
          kids: Actor.child(Kid, {
            each: ({ model }) => model.rows,
            key: (row) => row.two,
          }),
        },
      },
    },
  });
  const { root } = RuntimeOf.make(App);
  const keys = () =>
    (root.children as { kids: ReadonlyArray<{ key: string }> }).kids.map(
      ({ key }) => key,
    );
  root.send({ _tag: 'Counted' });
  expect(keys()).toEqual(['a']);
  root.send({ _tag: 'Turned' });
  expect(keys()).toEqual(['b']);
});

it('reads the keys of its rows again only when `each` gives another list', () => {
  const keys: Array<string> = [];
  const Kid = Actor.define('Kid', {
    props: { picked: Schema.Boolean },
  }).build({});
  const App = Actor.define('App', {
    model: { rows: Schema.Array(Schema.String), picked: Schema.String },
    message: {
      Picked: { row: Schema.String },
      Given: { rows: Schema.Array(Schema.String) },
    },
  }).build({
    init: () => ({ model: { rows: ['a', 'b'], picked: 'a' } }),
    on: {
      Picked: ({ row }) => ({ model: { picked: row } }),
      Given: ({ rows }) => ({ model: { rows } }),
    },
    children: {
      kids: Actor.child(Kid, {
        each: ({ model }) => model.rows,
        key: (row) => {
          keys.push(row);
          return row;
        },
        props: ({ model, row }) => ({ picked: row === model.picked }),
      }),
    },
  });
  const runtime = RuntimeOf.make(App);
  const { root } = runtime;
  const picked = () =>
    root.children.kids.flatMap((kid) => (kid.props.picked ? [kid.key] : []));
  root.send({ _tag: 'Picked', row: 'b' });
  keys.length = 0;
  root.send({ _tag: 'Picked', row: 'a' });
  expect(keys).toEqual([]);
  expect(picked()).toEqual(['a']);
  root.send({ _tag: 'Given', rows: ['c', 'a'] });
  expect(keys).toEqual(['c', 'a']);
  expect(root.children.kids.map((kid) => kid.key)).toEqual(['c', 'a']);
  expect(picked()).toEqual(['a']);
});
