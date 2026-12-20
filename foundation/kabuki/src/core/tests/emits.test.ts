import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { Actor, Path, Snapshot } from '../public.ts';
import type { Runtime } from '../public.ts';
import type { Instance } from '../types.ts';
import {
  applied,
  line,
  replayed,
  scoped,
  seek,
  send,
  tagOf,
  messageOf,
} from './fixtures.ts';

const Login = Actor.define('Login', {
  model: { name: Schema.String },
  message: { Typed: { name: Schema.String }, Submitted: {}, Cancelled: {} },
  emits: { SignedIn: { user: Schema.String }, Closed: {} },
});

const LoginLive = Login.build({
  init: () => ({ model: { name: '' } }),
  on: {
    Typed: ({ name }) => ({ model: { name } }),
    Submitted: (_, { model }) => ({
      emit: { _tag: 'SignedIn', user: model.name },
    }),
    Cancelled: () => ({ emit: [{ _tag: 'Closed' }] }),
  },
});

const Gate = Actor.define('Gate', {
  model: { signIns: Schema.Number },
  state: { Anonymous: {}, Authenticated: { user: Schema.String } },
  message: { LoggedIn: { user: Schema.String }, LoggedOut: {} },
});

const GateLive = Gate.build({
  init: () => ({ model: { signIns: 0 }, state: { _tag: 'Anonymous' } }),
  states: {
    Anonymous: {
      children: {
        login: Actor.child(LoginLive, {
          emits: { SignedIn: ({ user }) => ({ _tag: 'LoggedIn', user }) },
        }),
      },
      on: {
        LoggedIn: ({ user }, { model }) => ({
          model: { signIns: model.signIns + 1 },
          state: { _tag: 'Authenticated', user },
        }),
      },
    },
    Authenticated: {
      on: { LoggedOut: () => ({ state: { _tag: 'Anonymous' } }) },
    },
  },
});

const Row = Actor.define('Row', {
  message: { Removing: {} },
  emits: { Remove: {} },
}).build({ on: { Removing: () => ({ emit: { _tag: 'Remove' } }) } });

const List = Actor.define('List', {
  model: { ids: Schema.Array(Schema.String), title: Schema.String },
  message: {
    Removed: { id: Schema.String },
    Retitled: { title: Schema.String },
  },
}).build({
  init: () => ({ model: { ids: ['a', 'b'], title: '' } }),
  children: {
    rows: Actor.child(Row, {
      each: ({ model }) => model.ids,
      emits: { Remove: (_, id) => ({ _tag: 'Removed', id }) },
    }),
  },
  on: {
    Removed: ({ id }, { model }) => ({
      model: { ids: model.ids.filter((kept) => kept !== id) },
    }),
    Retitled: ({ title }) => ({ model: { title } }),
  },
});

const Leaf = Actor.define('Leaf', {
  model: { on: Schema.Boolean },
  message: { Go: {}, Echoed: {} },
  emits: { First: {}, Second: {} },
}).build({
  init: () => ({ model: { on: false } }),
  on: {
    Go: () => ({
      model: { on: true },
      emit: [{ _tag: 'First' }, { _tag: 'Second' }],
    }),
    Echoed: () => ({}),
  },
  workers: {
    echo: {
      while: ({ model }) => model.on,
      run: (self) =>
        self.send({ _tag: 'Echoed' }).pipe(Effect.andThen(Effect.never)),
    },
  },
});

const Middle = Actor.define('Middle', {
  message: { HeardFirst: {}, HeardSecond: {} },
  emits: { Up: {} },
}).build({
  children: {
    leaf: Actor.child(Leaf, {
      emits: {
        First: () => ({ _tag: 'HeardFirst' }),
        Second: () => ({ _tag: 'HeardSecond' }),
      },
    }),
  },
  on: {
    HeardFirst: () => ({ emit: { _tag: 'Up' } }),
    HeardSecond: () => ({}),
  },
});

const Top = Actor.define('Top', {
  message: { Upped: {} },
}).build({
  children: {
    middle: Actor.child(Middle, { emits: { Up: () => ({ _tag: 'Upped' }) } }),
  },
  on: { Upped: () => ({}) },
});

const LOGIN = Path.check(GateLive, 'Gate/Anonymous:login')!;

const at = (app: Runtime<any>, path: string): Instance | undefined =>
  Snapshot.at(app.snapshot, path as Path);

const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(Effect.provide(TestClock.layer())),
  );

describe('Emits', () => {
  it("become the parent's Message, handled before `send` returns", () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(GateLive);
        send(app, LOGIN, { _tag: 'Typed', name: 'ada' });
        send(app, LOGIN, { _tag: 'Submitted' });
        expect(app.snapshot.root.state).toEqual({
          _tag: 'Authenticated',
          user: 'ada',
        });
        expect(app.snapshot.root.model).toEqual({ signIns: 1 });
        expect(at(app, LOGIN)).toBeUndefined();
      }),
    ));

  it('are in the log as the parent’s Message, Sent by the Child', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(GateLive);
        send(app, LOGIN, { _tag: 'Submitted' });
        const [submitted, loggedIn] = line(app);
        expect(messageOf(submitted!)).toEqual({ _tag: 'Submitted' });
        expect(loggedIn!.to).toBe('Gate');
        expect(messageOf(loggedIn!)).toEqual({ _tag: 'LoggedIn', user: '' });
        expect(loggedIn!.from).toEqual({
          kind: 'emit',
          instance: LOGIN,
          name: 'SignedIn',
        });
        expect(replayed(app)).toEqual(app.snapshot);
        expect(
          line(app)
            .filter((entry) => entry.to === LOGIN)
            .map((entry) => tagOf(entry)),
        ).toEqual(['Submitted']);
        expect(Snapshot.at(seek(app, null), LOGIN)).toBeDefined();
        expect(Snapshot.at(seek(app, 0), LOGIN)).toBeDefined();
        expect(Snapshot.at(seek(app, 1), LOGIN)).toBeUndefined();
      }),
    ));

  it('a slot does not turn is not heard', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(GateLive);
        send(app, LOGIN, { _tag: 'Cancelled' });
        expect(line(app)).toHaveLength(1);
        expect(app.snapshot.root.state._tag).toBe('Anonymous');
      }),
    ));

  it('are handed the key of the Child of `each` that Emitted them', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        send(app, 'List/rows[a]', { _tag: 'Removing' });
        expect(app.snapshot.root.model).toEqual({ ids: ['b'], title: '' });
        expect(at(app, 'List/rows[a]')).toBeUndefined();
      }),
    ));

  it('are played before a Message already waiting, so the Child’s entry is followed by its parent’s', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Middle);
        send(app, 'Middle/leaf', { _tag: 'Go' });
        expect(line(app).map((e) => [e.to, tagOf(e)])).toEqual([
          ['Middle/leaf', 'Go'],
          ['Middle', 'HeardFirst'],
          ['Middle', 'HeardSecond'],
          ['Middle/leaf', 'Echoed'],
        ]);
      }),
    ));

  it('are played depth first: each Emit’s own Emits before the next one', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Top);
        send(app, 'Top/middle/leaf', { _tag: 'Go' });
        expect(line(app).map((e) => [e.to, tagOf(e)])).toEqual([
          ['Top/middle/leaf', 'Go'],
          ['Top/middle', 'HeardFirst'],
          ['Top', 'Upped'],
          ['Top/middle', 'HeardSecond'],
          ['Top/middle/leaf', 'Echoed'],
        ]);
        expect(
          line(app)
            .slice(1, 4)
            .map(({ from }) => from.kind),
        ).toEqual(['emit', 'emit', 'emit']);
        const times = line(app).map(({ at }) => at);
        expect(times.slice(1, 4)).toEqual([times[0], times[0], times[0]]);
        expect(times).toEqual([...times].sort((a, b) => a - b));
      }),
    ));

  it('of the root go to whoever the Runtime was made with, and nowhere without one', () =>
    run(
      Effect.gen(function* () {
        const heard: Array<unknown> = [];
        const app = yield* scoped(LoginLive, {
          emitted: (emit) => void heard.push(emit),
        });
        send(app, 'Login', { _tag: 'Typed', name: 'ada' });
        send(app, 'Login', { _tag: 'Submitted' });
        send(app, 'Login', { _tag: 'Cancelled' });
        expect(heard).toEqual([
          { _tag: 'SignedIn', user: 'ada' },
          { _tag: 'Closed' },
        ]);
        expect(line(app).map((entry) => tagOf(entry))).toEqual([
          'Typed',
          'Submitted',
          'Cancelled',
        ]);
        const alone = yield* scoped(LoginLive);
        send(alone, 'Login', { _tag: 'Submitted' });
        expect(line(alone)).toHaveLength(1);
      }),
    ));

  it('are checked against their Schema', () => {
    const Bad = Login.build({
      init: () => ({ model: { name: '' } }),
      on: { Submitted: () => ({ emit: { _tag: 'SignedIn' } as never }) },
    });
    const first = Snapshot.init(Bad);
    expect(() =>
      applied(Bad, first, {
        to: first.root.path,
        message: { _tag: 'Submitted' },
        from: { kind: 'outside' },
        at: 0,
      }),
    ).toThrow(/Emitted/);
  });
});

describe('An Update', () => {
  it('gives only the fields of the Model that change', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        send(app, 'List', { _tag: 'Retitled', title: 'Mine' });
        expect(app.snapshot.root.model).toEqual({
          ids: ['a', 'b'],
          title: 'Mine',
        });
      }),
    ));

  it('keeps the same Model while no field it gives changes', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(List);
        send(app, 'List', { _tag: 'Retitled', title: 'Mine' });
        const before = app.snapshot.root;
        send(app, 'List', { _tag: 'Retitled', title: 'Mine' });
        expect(app.snapshot.root).toBe(before);
        expect(line(app)).toHaveLength(2);
      }),
    ));
});

describe('Actor.define', () => {
  it('makes the Schemas from fields and cases', () => {
    const { schemas } = GateLive.definition;
    expect(Schema.isSchema(schemas.model)).toBe(true);
    expect(
      Schema.is(schemas.state!)({ _tag: 'Authenticated', user: 'a' }),
    ).toBe(true);
    expect(Schema.is(schemas.message!)({ _tag: 'LoggedOut' })).toBe(true);
    expect(GateLive.definition.states).toEqual(['Anonymous', 'Authenticated']);
  });

  it('refuses the State blocks under `state`', () => {
    expect(() =>
      Gate.build({
        init: () => ({ model: { signIns: 0 }, state: { _tag: 'Anonymous' } }),
        state: {},
      } as never),
    ).toThrow(/`states`/);
  });
});

export const types = () => {
  Actor.define('NotAStruct', {
    // @ts-expect-error the Model must be a struct
    model: Schema.Number,
  });
  Gate.build({
    init: () => ({ model: { signIns: 0 }, state: { _tag: 'Anonymous' } }),
    on: {
      // @ts-expect-error a field the Model does not have
      LoggedOut: () => ({ model: { signOuts: 1 } }),
    },
  });
  Gate.build({
    init: () => ({ model: { signIns: 0 }, state: { _tag: 'Anonymous' } }),
    children: {
      login: Actor.child(LoginLive, {
        emits: {
          SignedIn: ({ user }) => ({ _tag: 'LoggedIn', user }),
          // @ts-expect-error the parent has no such Message
          Closed: () => ({ _tag: 'Closed' }),
        },
      }),
    },
  });
  Login.build({
    init: () => ({ model: { name: '' } }),
    on: {
      // @ts-expect-error Login Emits no `Gone`
      Submitted: () => ({ emit: { _tag: 'Gone' } }),
    },
  });
};
