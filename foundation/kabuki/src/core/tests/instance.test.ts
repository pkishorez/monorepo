import { Context, Effect, Layer, Schema } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import type { Runtime } from '../public.ts';
import { Actor, Path, Snapshot } from '../public.ts';
import type { Types } from '../actor/index.ts';
import type { Instance } from '../types.ts';
import {
  line,
  outcome,
  to,
  Login,
  Auth,
  settle,
  at,
  run,
  started,
  Counter,
  Board,
  heard,
  applied,
  replayed,
  seek,
  scoped,
  send,
  tagOf,
} from './fixtures.ts';

describe('a tree of Actors', () => {
  it('moves through States, Invoking and stopping Children', () =>
    run(
      Effect.gen(function* () {
        const app = yield* started;
        yield* settle;
        expect(app.snapshot.root.state._tag).toBe('Anonymous');
        expect(Object.keys(app.snapshot.root.children)).toEqual(['login']);

        send(app, 'Auth/Anonymous:login', {
          _tag: 'Typed',
          name: 'ada',
        });
        send(app, 'Auth/Anonymous:login', { _tag: 'Submitted' });
        yield* settle;
        expect(app.snapshot.root.state).toEqual({
          _tag: 'Authenticated',
          user: 'ada',
        });

        send(app, 'Auth/Authenticated:todos', {
          _tag: 'Added',
          text: 'write tests',
        });
        expect(at(app, 'Auth/Authenticated:todos').model).toEqual({
          items: ['write tests'],
        });

        send(app, 'Auth/Authenticated:todos', { _tag: 'Quit' });
        yield* settle;
        expect(app.snapshot.root.state._tag).toBe('Anonymous');
        expect(
          send(app, 'Auth/Authenticated:todos', {
            _tag: 'Added',
            text: 'too late',
          }),
        ).toBe('refused');

        const tagAt = (entry: number | null, path: string) =>
          Snapshot.at(seek(app, entry), path as never)?.state._tag ?? '';
        expect(
          line(app).map(
            (e, n) =>
              `${e.to} ${tagOf(e)} ${outcome(app, n)} ${tagAt(n === 0 ? null : n - 1, e.to)}→${tagAt(n, e.to)}`,
          ),
        ).toEqual([
          'Auth CheckedSession handled Checking→Anonymous',
          'Auth/Anonymous:login Typed handled Single→Single',
          'Auth/Anonymous:login Submitted handled Single→Single',
          'Auth LoggedIn handled Anonymous→Authenticated',
          'Auth/Authenticated:todos Added handled Single→Single',
          'Auth/Authenticated:todos Quit handled Single→Single',
          'Auth LoggedOut handled Authenticated→Anonymous',
        ]);
        expect(
          line(app).map(({ from }) =>
            from.kind === 'command' || from.kind === 'worker'
              ? `${from.kind} ${from.instance} ${from.name}`
              : from.kind,
          ),
        ).toEqual([
          'worker Auth check',
          'outside',
          'outside',
          'command Auth/Anonymous:login signIn',
          'outside',
          'outside',
          'command Auth/Authenticated:todos logOut',
        ]);
        expect(replayed(app)).toEqual(app.snapshot);
        expect(seek(app, null).root.state._tag).toBe('Checking');
        expect(Object.values(app.snapshot.root.children)).toMatchObject([
          { path: 'Auth/Anonymous:login' },
        ]);
      }),
    ));

  it('names every State an Actor can be in', () => {
    expect(Auth.definition.states).toEqual([
      'Checking',
      'Anonymous',
      'Authenticated',
    ]);
    expect(Login.definition.states).toEqual(['Single']);
  });

  it('ignores a Message the current State has no rule for', () =>
    run(
      Effect.gen(function* () {
        const app = yield* started;
        yield* settle;
        send(app, 'Auth', { _tag: 'LoggedOut' });
        expect(outcome(app, line(app).length - 1)).toBe('ignored');
      }),
    ));

  it('checks every Message against its Schema, and refuses it at the Send before anything changes', () =>
    run(
      Effect.gen(function* () {
        const app = yield* started;
        yield* settle;
        const before = app.snapshot;
        const entries = line(app).length;
        expect(send(app, 'Auth', { _tag: 'Renamed', user: 42 as never })).toBe(
          'refused',
        );
        expect(send(app, 'Auth', { _tag: 'Nope' })).toBe('refused');
        expect(app.snapshot).toBe(before);
        const played = (message: { readonly _tag: string }) =>
          applied(Auth, before, {
            to: before.root.path,
            message,
            from: { kind: 'outside' },
            at: 0,
          });
        expect(() => played({ _tag: 'Renamed', user: 42 } as never)).toThrow(
          /Auth: Message "Renamed" does not match its Schema/,
        );
        expect(() => played({ _tag: 'Nope' })).toThrow(
          /Auth: Message "Nope" does not match its Schema/,
        );
        expect(line(app)).toHaveLength(entries);
        send(app, 'Auth', { _tag: 'LoggedOut' });
        expect(line(app)).toHaveLength(entries + 1);
      }),
    ));

  it('checks every Input, and the Model and State init and each Update give', () => {
    const Row = Actor.define('Row', {
      input: Schema.Struct({ text: Schema.String }),
      model: Schema.Struct({ text: Schema.String }),
    }).build({ init: ({ text }) => ({ model: { text } }) });
    const Sheet = Actor.define('Sheet', {
      model: Schema.Struct({ count: Schema.Number, row: Schema.Unknown }),
      state: Schema.TaggedUnion({ Open: {}, Shut: {} }),
      message: Schema.TaggedUnion({
        Counted: { by: Schema.Number },
        Shut: {},
      }),
    }).build({
      init: () => ({
        model: { count: 0, row: 'a' },
        state: { _tag: 'Open' },
      }),
      children: {
        row: Actor.child(Row, {
          input: ({ model }) => ({ text: model.row as string }),
        }),
      },
      on: {
        Counted: ({ by }, { model }) => ({
          model: { ...model, count: by > 1 ? (String(by) as never) : by },
        }),
        Shut: () => ({ state: { _tag: 'Closed' } as never }),
      },
    });
    const first = Snapshot.init(Sheet);
    const sent = (message: Types<typeof Sheet>['message']) =>
      applied(Sheet, first, {
        to: first.root.path,
        message,
        from: { kind: 'view', instance: first.root.path },
        at: 0,
      });

    expect(sent({ _tag: 'Counted', by: 1 }).outcome).toBe('handled');
    expect(() => sent({ _tag: 'Counted', by: 2 })).toThrow(
      /Sheet: the Model the Update for "Counted" in Open gave Sheet does not match its Schema\nExpected number\n {2}at \["count"\]/,
    );
    expect(() => sent({ _tag: 'Shut' })).toThrow(
      /Sheet: the State the Update for "Shut" in Open gave Sheet does not match its Schema/,
    );
    expect(() => Snapshot.init(Row, { text: 7 as never })).toThrow(
      /Row: the Input of Row does not match its Schema/,
    );
    const Bad = Actor.define('Bad', {
      state: Schema.TaggedUnion({ On: {} }),
    }).build({ init: () => ({ state: { _tag: 'Off' } as never }) });
    expect(() => Snapshot.init(Bad)).toThrow(
      /Bad: the State init gave Bad does not match its Schema/,
    );

    return run(
      Effect.gen(function* () {
        const app = yield* scoped(Sheet);
        const before = app.snapshot.root;
        expect(() => send(app, 'Sheet', { _tag: 'Counted', by: 2 })).toThrow(
          /the Model the Update for "Counted"/,
        );
        expect(app.snapshot.root).toBe(before);
        expect(line(app)).toHaveLength(0);
        send(app, 'Sheet', { _tag: 'Counted', by: 1 });
        expect(line(app)).toHaveLength(1);
      }),
    );
  });

  it('keeps every Instance off the changed path the same object', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Board);
        const before = app.snapshot.root;
        send(app, 'Board/left', { _tag: 'Bumped' });
        const after = app.snapshot.root;
        expect(after).not.toBe(before);
        expect(after.children['right']).toBe(before.children['right']);
        expect(after.children['left']).not.toBe(before.children['left']);
      }),
    ));
});

describe('keyed Children', () => {
  const Row = Actor.define('Row', {
    input: Schema.Struct({ text: Schema.String }),
    model: Schema.Struct({ text: Schema.String, done: Schema.Boolean }),
    message: Schema.TaggedUnion({ Toggled: {} }),
  }).build({
    init: ({ text }) => ({ model: { text, done: false } }),
    on: {
      Toggled: (_, { model }) => ({ model: { ...model, done: !model.done } }),
    },
  });

  const List = Actor.define('List', {
    model: Schema.Struct({
      ids: Schema.Array(Schema.String),
      next: Schema.Number,
    }),
    message: Schema.TaggedUnion({
      Added: { text: Schema.String },
      Removed: { id: Schema.String },
      Reversed: {},
    }),
  }).build({
    init: () => ({ model: { ids: [], next: 0 } }),
    children: {
      rows: Actor.child(Row, {
        each: ({ model }) => model.ids,
        input: (_, id) => ({ text: `#${id}` }),
      }),
    },
    on: {
      Added: (_, { model }) => ({
        model: { ids: [...model.ids, `${model.next}`], next: model.next + 1 },
      }),
      Removed: ({ id }, { model }) => ({
        model: { ...model, ids: model.ids.filter((kept) => kept !== id) },
      }),
      Reversed: (_, { model }) => ({
        model: { ...model, ids: [...model.ids].reverse() },
      }),
    },
  });

  const rows = (app: Runtime<any>) =>
    app.snapshot.root.children['rows'] as ReadonlyArray<Instance>;

  it('follow the Model by key, each starting from its Input', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        send(app, 'List', { _tag: 'Added', text: '' });
        send(app, 'List', { _tag: 'Added', text: '' });
        expect(rows(app).map((row) => [row.path, row.model])).toEqual([
          ['List/rows[0]', { text: '#0', done: false }],
          ['List/rows[1]', { text: '#1', done: false }],
        ]);

        send(app, 'List/rows[1]', { _tag: 'Toggled' });
        const toggled = rows(app)[1];
        send(app, 'List', { _tag: 'Reversed' });
        expect(
          rows(app).map((row) => Path.parse(row.path).path[0]!.key),
        ).toEqual(['1', '0']);
        expect(rows(app)[0]).toBe(toggled);
      }),
    ));

  it('a key Invoked again is a new Instance', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        send(app, 'List', { _tag: 'Added', text: '' });
        const row = app.root.children.rows[0]!;
        send(app, 'List/rows[0]', { _tag: 'Toggled' });
        send(app, 'List', { _tag: 'Removed', id: '0' });
        expect(rows(app)).toEqual([]);
        const before = line(app).length;
        expect(send(app, 'List/rows[0]', { _tag: 'Toggled' })).toBe('refused');
        expect(row.send({ _tag: 'Toggled' })).toBe('refused');
        expect(line(app)).toHaveLength(before);
      }),
    ));

  it('a Child whose Actor takes Input must be handed it', () => {
    const Forgot = Actor.define('Forgot', {}).build({
      // @ts-expect-error input is missing
      children: { rows: Actor.child(Row, { each: () => ['a'] }) },
    });
    expect(Forgot).toBeDefined();
  });
});

describe('a Child written with `while`', () => {
  const Light = Actor.define('Light', {}).build({
    workers: {
      glow: {
        run: () =>
          Effect.addFinalizer(() =>
            Effect.sync(() => heard.push('glow stopped')),
          ).pipe(Effect.andThen(Effect.never)),
      },
    },
  });

  const Room = Actor.define('Room', {
    model: Schema.Struct({ lit: Schema.Boolean }),
    message: Schema.TaggedUnion({ Switched: {} }),
  }).build({
    init: () => ({ model: { lit: false } }),
    children: {
      light: Actor.child(Light, { while: ({ model }) => model.lit }),
      counter: Actor.child(Counter, { while: ({ model }) => model.lit }),
    },
    on: { Switched: (_, { model }) => ({ model: { lit: !model.lit } }) },
  });

  it('exists only while its test holds, a fresh Instance each time', () =>
    run(
      Effect.gen(function* () {
        heard.length = 0;
        const app = yield* scoped(Room);
        expect(app.snapshot.root.children).toEqual({});

        send(app, 'Room', { _tag: 'Switched' });
        yield* settle;
        expect(Object.keys(app.snapshot.root.children).sort()).toEqual([
          'counter',
          'light',
        ]);
        send(app, 'Room/counter', { _tag: 'Bumped' });
        expect(at(app, 'Room/counter').model).toEqual({ count: 1 });
        const first = app.at(to(app, 'Room/counter'))!;

        send(app, 'Room', { _tag: 'Switched' });
        yield* settle;
        expect(app.snapshot.root.children).toEqual({});
        expect(heard).toEqual(['glow stopped']);

        send(app, 'Room', { _tag: 'Switched' });
        expect(at(app, 'Room/counter').model).toEqual({ count: 0 });
        expect(app.at(to(app, 'Room/counter'))).not.toBe(first);
        const before = line(app).length;
        expect(first.stopped).toBe(true);
        expect(first.send({ _tag: 'Bumped' })).toBe('refused');
        expect(line(app)).toHaveLength(before);
        expect(at(app, 'Room/counter').model).toEqual({ count: 0 });
      }),
    ));

  it('is restored, saved and loaded whether it is there or not', () =>
    run(
      Effect.gen(function* () {
        const live = yield* scoped(Room);
        const other = yield* scoped(Room);
        const carried = Effect.gen(function* () {
          yield* Effect.promise(() => other.restore(live.snapshot));
          expect(other.snapshot).toBe(live.snapshot);
          expect(
            Snapshot.load(Room, Snapshot.save(Room, live.snapshot)),
          ).toEqual(live.snapshot);
        });
        const light = to(live, 'Room/light');

        yield* carried;
        expect(other.at(light)).toBeUndefined();
        send(live, 'Room', { _tag: 'Switched' });
        yield* carried;
        expect(other.at(light)?.workers).toMatchObject([
          { name: 'glow', key: '', status: 'running' },
        ]);
        send(live, 'Room', { _tag: 'Switched' });
        yield* carried;
        expect(other.at(light)).toBeUndefined();

        const loaded = yield* scoped(Room, { snapshot: replayed(live) });
        expect(loaded.snapshot).toEqual(live.snapshot);
      }),
    ));

  it('is checked like any other Child', () => {
    const Forgot = Actor.define('Forgot', {}).build({
      children: {
        // @ts-expect-error a Child is written with `while` or `each`, never both
        light: Actor.child(Light, { while: () => true, each: () => ['a'] }),
      },
    });
    expect(Forgot).toBeDefined();
  });
});

describe('a single Child written with a `key`', () => {
  const Tab = Actor.define('Tab', {
    model: Schema.Struct({ open: Schema.NullOr(Schema.String) }),
    message: Schema.TaggedUnion({
      Opened: { name: Schema.NullOr(Schema.String) },
    }),
  }).build({
    init: () => ({ model: { open: null } }),
    children: {
      page: Actor.child(Counter, {
        while: ({ model }) => model.open !== null,
        key: ({ model }) => model.open ?? '',
      }),
    },
    on: { Opened: ({ name }) => ({ model: { open: name } }) },
  });

  it('is one Instance, Invoked again when its key changes', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Tab);
        expect(app.snapshot.root.children).toEqual({});

        send(app, 'Tab', { _tag: 'Opened', name: 'a' });
        send(app, 'Tab/page[a]', { _tag: 'Bumped' });
        expect(at(app, 'Tab/page[a]').model).toEqual({ count: 1 });

        const a = app.at(to(app, 'Tab/page[a]'))!;
        send(app, 'Tab', { _tag: 'Opened', name: 'a' });
        expect(at(app, 'Tab/page[a]').model).toEqual({ count: 1 });
        expect(app.at(to(app, 'Tab/page[a]'))).toBe(a);

        send(app, 'Tab', { _tag: 'Opened', name: 'b' });
        const held = app.snapshot.root.children['page'] as Instance;
        expect(held.path).toBe('Tab/page[b]');
        expect(held.model).toEqual({ count: 0 });
        expect(a.stopped).toBe(true);

        send(app, 'Tab', { _tag: 'Opened', name: 'a' });
        expect(at(app, 'Tab/page[a]').model).toEqual({ count: 0 });
        expect(app.at(to(app, 'Tab/page[a]'))).not.toBe(a);

        const loaded = yield* scoped(Tab, { snapshot: replayed(app) });
        expect(loaded.snapshot).toEqual(app.snapshot);
      }),
    ));
});

describe('written at the top or in a State', () => {
  class Clock2 extends Context.Service<
    Clock2,
    { readonly tick: Effect.Effect<void> }
  >()('test/Clock2') {}

  const Ticker = Actor.define('Ticker', {
    requires: [Clock2],
    model: Schema.Struct({ ticks: Schema.Number }),
    message: Schema.TaggedUnion({ Ticked: {} }),
  }).build({
    init: () => ({ model: { ticks: 0 } }),
    on: { Ticked: (_, { model }) => ({ model: { ticks: model.ticks + 1 } }) },
    workers: {
      alive: {
        run: () =>
          Effect.addFinalizer(() =>
            Effect.sync(() => heard.push('ticker gone')),
          ).pipe(
            Effect.andThen(Effect.flatMap(Clock2, (clock) => clock.tick)),
            Effect.andThen(Effect.never),
          ),
      },
    },
  });

  const Door = Actor.define('Door', {
    state: Schema.TaggedUnion({ Open: {}, Shut: {} }),
    model: Schema.Struct({ loud: Schema.Boolean }),
    message: Schema.TaggedUnion({ Toggle: {}, Hush: {} }),
  }).build({
    init: () => ({ model: { loud: true }, state: { _tag: 'Open' } }),
    provides: {
      capabilities: [Clock2],
      layer: () =>
        Layer.succeed(Clock2, {
          tick: Effect.sync(() => heard.push('tick')),
        }),
    },
    children: { ticker: Actor.child(Ticker) },
    on: { Hush: (_, { model }) => ({ model: { ...model, loud: false } }) },
    states: {
      Open: {
        children: { guest: Actor.child(Counter) },
        on: { Toggle: () => ({ state: { _tag: 'Shut' } }) },
        workers: {
          creak: {
            while: ({ model }) => model.loud,
            run: () =>
              Effect.addFinalizer(() =>
                Effect.sync(() => heard.push('creak stopped')),
              ).pipe(Effect.andThen(Effect.never)),
          },
        },
      },
      Shut: { on: { Toggle: () => ({ state: { _tag: 'Open' } }) } },
    },
  });

  it('a Child written at the top lasts through Transitions, with its data and work', () =>
    run(
      Effect.gen(function* () {
        heard.length = 0;
        const app = yield* scoped(Door);
        yield* settle;
        expect(heard).toEqual(['tick']);
        expect(Object.keys(app.snapshot.root.children).sort()).toEqual([
          'guest',
          'ticker',
        ]);

        const ticker = app.at(to(app, 'Door/ticker'))!;
        const guest = app.at(to(app, 'Door/Open:guest'))!;
        send(app, 'Door/ticker', { _tag: 'Ticked' });
        send(app, 'Door', { _tag: 'Toggle' });
        send(app, 'Door', { _tag: 'Toggle' });
        yield* settle;

        expect(at(app, 'Door/ticker').model).toEqual({ ticks: 1 });
        expect(app.at(to(app, 'Door/ticker'))).toBe(ticker);
        expect(at(app, 'Door/Open:guest')).toBeDefined();
        expect(app.at(to(app, 'Door/Open:guest'))).not.toBe(guest);
        expect(guest.stopped).toBe(true);
        expect(heard).toEqual(['tick', 'creak stopped']);
        expect(replayed(app)).toEqual(app.snapshot);
      }),
    ));

  it('a Worker in a State block runs only in that State, and only while its test holds', () =>
    run(
      Effect.gen(function* () {
        heard.length = 0;
        const app = yield* scoped(Door);
        yield* settle;
        expect(
          (app.at(to(app, 'Door'))?.workers ?? []).map((w) => w.name),
        ).toEqual(['creak']);
        send(app, 'Door', { _tag: 'Hush' });
        yield* settle;
        expect(heard).toEqual(['tick', 'creak stopped']);
        expect(Door.definition.workers['creak']).toMatchObject({
          kind: 'while',
          state: 'Open',
        });
      }),
    ));

  it('a top-level Child is drawn in every State', () => {
    const kids: Types<typeof Door>['children']['Shut'] = {
      ticker: { actor: Ticker },
    };
    expect(kids).toBeDefined();
  });

  it('a name written twice is an error', () => {
    expect(() =>
      Actor.define('Twice', {
        state: Schema.TaggedUnion({ A: {} }),
      }).build({
        init: () => ({ state: { _tag: 'A' } }),
        children: { kid: Actor.child(Counter) },
        // @ts-expect-error a slot name is used once per Actor
        states: { A: { children: { kid: Actor.child(Counter) } } },
      }),
    ).toThrow('Child "kid" is written at the top and in A');
  });

  it('a Message with no rule at any level is warned about once, when built', () => {
    const logged = vi.spyOn(console, 'log').mockImplementation(() => {});
    const shape = {
      state: Schema.TaggedUnion({ A: {}, B: {} }),
      message: Schema.Union([
        Schema.TaggedStruct('Went', { to: Schema.String }),
        Schema.TaggedStruct('Forgot', {}),
      ]),
    };
    const warned = () =>
      logged.mock.calls.filter((call) =>
        call.join(' ').includes('Message "Forgot" has no rule'),
      ).length;
    Actor.define('Forgetful', shape).build({
      init: () => ({ state: { _tag: 'A' } }),
      states: {
        A: {
          on: {
            Went: ({ to }) => ({ state: to ? { _tag: 'B' } : { _tag: 'A' } }),
          },
        },
      },
    });
    expect(warned()).toBe(1);
    Actor.define('Careful', shape).build({
      init: () => ({ state: { _tag: 'A' } }),
      on: { Forgot: () => ({}) },
      states: { B: { on: { Went: () => ({}) } } },
    });
    expect(warned()).toBe(1);
    logged.mockRestore();
  });

  it('a misspelled Message or State does not compile', () => {
    const Typo = Actor.define('Typo', {
      state: Schema.TaggedUnion({ Idle: {}, Loading: {} }),
      message: Schema.TaggedUnion({ Typed: {} }),
    });
    expect(() =>
      Typo.build({
        init: () => ({ state: { _tag: 'Idle' } }),
        // @ts-expect-error: no Message is tagged Typd
        on: { Typed: () => ({}), Typd: () => ({}) },
        // @ts-expect-error: no State is tagged Lodaing
        states: { Lodaing: {} },
      }),
    ).not.toThrow();
  });
});

it('opens and closes a State lifetime for a Child first invoked after startup', () =>
  run(
    Effect.gen(function* () {
      const changes: string[] = [];
      const Child = Actor.define('LateWorker', {}).build({
        workers: {
          listen: {
            run: () =>
              Effect.gen(function* () {
                changes.push('open');
                yield* Effect.addFinalizer(() =>
                  Effect.sync(() => changes.push('close')),
                );
                yield* Effect.never;
              }),
          },
        },
      });
      const Parent = Actor.define('Parent', {
        state: { Idle: {}, Active: {} },
        message: { Toggle: {} },
      }).build({
        init: () => ({ state: { _tag: 'Idle' } }),
        states: {
          Idle: { on: { Toggle: () => ({ state: { _tag: 'Active' } }) } },
          Active: {
            children: { child: Actor.child(Child) },
            on: { Toggle: () => ({ state: { _tag: 'Idle' } }) },
          },
        },
      });
      const app = yield* scoped(Parent);
      for (let i = 0; i < 4; i++) {
        app.root.send({ _tag: 'Toggle' });
        yield* settle;
        expect('child' in app.root.children).toBe(i % 2 === 0);
      }
      expect(changes).toEqual(['open', 'close', 'open', 'close']);
    }),
  ));
