import {
  Context,
  Duration,
  Effect,
  Layer,
  Queue,
  Schema,
  SubscriptionRef,
} from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { expect } from 'vitest';
import { Actor, Command, Path, Runtime, Snapshot } from '../public.ts';
import type { AnyActor, Entry, From, Instance, Sent } from '../types.ts';

export class Server extends Context.Service<
  Server,
  { readonly checkSession: Effect.Effect<string | undefined> }
>()('test/Server') {}

export class SignIn extends Context.Service<
  SignIn,
  { readonly complete: (user: string) => Effect.Effect<void> }
>()('test/SignIn') {}

export class Session extends Context.Service<
  Session,
  {
    readonly user: SubscriptionRef.SubscriptionRef<string>;
    readonly logOut: Effect.Effect<void>;
  }
>()('test/Session') {}

export const signIn = Command.make('signIn', {
  args: Schema.Struct({ name: Schema.String }),
  run: ({ name }) =>
    Effect.gen(function* () {
      yield* (yield* SignIn).complete(name);
    }),
});

export const Login = Actor.define('Login', {
  requires: [SignIn],
  model: Schema.Struct({ name: Schema.String, typedAt: Schema.Number }),
  message: Schema.TaggedUnion({
    Typed: { name: Schema.String },
    Submitted: {},
  }),
}).build({
  init: () => ({ model: { name: '', typedAt: 0 } }),
  on: {
    Typed: (message, { at }) => ({
      model: { name: message.name, typedAt: at },
    }),
    Submitted: (_, { model }) => ({ command: signIn({ name: model.name }) }),
  },
});

export const logOut = Command.make('logOut', {
  run: () =>
    Effect.gen(function* () {
      yield* (yield* Session).logOut;
    }),
});

export const Todos = Actor.define('Todos', {
  requires: [Session],
  model: Schema.Struct({ items: Schema.Array(Schema.String) }),
  message: Schema.TaggedUnion({ Added: { text: Schema.String }, Quit: {} }),
}).build({
  init: () => ({ model: { items: [] } }),
  on: {
    Added: (message, { model }) => ({
      model: { items: [...model.items, message.text] },
    }),
    Quit: () => ({ command: logOut() }),
  },
});

export const AuthState = Schema.TaggedUnion({
  Checking: {},
  Anonymous: {},
  Authenticated: { user: Schema.String },
});

export const Auth = Actor.define('Auth', {
  requires: [Server],
  state: AuthState,
  message: Schema.TaggedUnion({
    CheckedSession: { user: Schema.optional(Schema.String) },
    LoggedIn: { user: Schema.String },
    Renamed: { user: Schema.String },
    LoggedOut: {},
  }),
}).build({
  init: () => ({ state: { _tag: 'Checking' } }),
  states: {
    Checking: {
      workers: {
        check: {
          run: (self) =>
            Effect.gen(function* () {
              const user = yield* (yield* Server).checkSession;
              yield* self.send({ _tag: 'CheckedSession', user });
            }),
        },
      },
      on: {
        CheckedSession: ({ user }) => ({
          state: user ? { _tag: 'Authenticated', user } : { _tag: 'Anonymous' },
        }),
      },
    },
    Anonymous: {
      children: { login: Actor.child(Login) },
      provides: {
        capabilities: [SignIn],
        layer: (self) =>
          Layer.succeed(SignIn, {
            complete: (user) => self.send({ _tag: 'LoggedIn', user }),
          }),
      },
      on: {
        LoggedIn: ({ user }) => ({ state: { _tag: 'Authenticated', user } }),
      },
    },
    Authenticated: {
      children: { todos: Actor.child(Todos) },
      provides: {
        capabilities: [Session],
        layer: (self) =>
          Layer.effect(
            Session,
            Effect.gen(function* () {
              built.push((yield* self.get).state.user);
              const user = yield* SubscriptionRef.make(
                (yield* self.get).state.user,
              );
              const changes = yield* self.changes;
              yield* Queue.take(changes).pipe(
                Effect.flatMap(({ state }) =>
                  SubscriptionRef.set(user, state.user),
                ),
                Effect.forever,
                Effect.forkScoped,
              );
              return { user, logOut: self.send({ _tag: 'LoggedOut' }) };
            }),
          ),
      },
      on: {
        Renamed: ({ user }) => ({ state: { _tag: 'Authenticated', user } }),
        LoggedOut: () => ({ state: { _tag: 'Anonymous' } }),
      },
    },
  },
});

export const built: Array<string> = [];

export const ServerLive = Layer.succeed(Server, {
  checkSession: Effect.succeed(undefined),
});

export const settle = Effect.gen(function* () {
  for (let i = 0; i < 10; i++) yield* Effect.yieldNow;
});

export const at = (app: Runtime<any>, path: string): Instance => {
  const instance = Snapshot.at(app.snapshot, path as Path);
  expect(instance, path).toBeDefined();
  return instance!;
};

export const to = (app: Runtime<any>, text: string): Path => {
  const path = Path.check(app.actor, text);
  expect(path, text).toBeDefined();
  return path!;
};

export interface Log {
  start: Snapshot;
  entries: Array<Entry>;
}

const recorded = new WeakMap<Runtime<any>, Log>();

const record = <R extends Runtime<any>>(app: R, start: boolean): R => {
  const kept: Log = { start: app.snapshot, entries: [] };
  recorded.set(app, kept);
  app.subscribe((entries) => {
    kept.entries.push(...entries);
  });
  if (start) void app.start();
  return app;
};

export const scoped = ((actor: any, options?: any) =>
  Effect.map(Runtime.scoped(actor, { ...options, running: false }), (app) =>
    record(app, options?.running !== false),
  )) as typeof Runtime.scoped;

export const make = ((actor: any, options?: any) =>
  record(
    Runtime.make(actor, { ...options, running: false }),
    options?.running !== false,
  )) as typeof Runtime.make;

export const logOf = (app: Runtime<any>): Log => {
  const kept = recorded.get(app);
  if (!kept) throw new Error('make the Runtime with the fixtures to read it');
  return kept;
};

export const line = (app: Runtime<any>): ReadonlyArray<Entry> => [
  ...logOf(app).entries,
];

export const tagOf = (entry: Entry): string =>
  'message' in entry ? entry.message._tag : `data ${entry.data.name}`;

export const messageOf = (entry: Entry): unknown =>
  'message' in entry ? entry.message : undefined;

export const tags = (app: Runtime<any>): ReadonlyArray<string> =>
  line(app).map(tagOf);

export const seek = <A extends AnyActor>(
  app: Runtime<A>,
  index: number | null,
): Snapshot<A> => {
  const { start, entries } = logOf(app);
  if (index !== null && !(index >= 0 && index < entries.length))
    throw new RangeError(`no entry ${index}`);
  return Snapshot.replay(
    app.actor,
    start as Snapshot<A>,
    entries.slice(0, index === null ? 0 : index + 1),
  );
};

export const applied = <A extends AnyActor>(
  actor: A,
  snapshot: Snapshot<A>,
  entry: Entry,
) => {
  const runtime = Runtime.make(actor as AnyActor, {
    snapshot: snapshot as Snapshot,
    mode: 'snapshot',
  });
  const played = runtime.apply(entry);
  return { ...played, snapshot: runtime.snapshot as Snapshot<A> };
};

export const replayed = <A extends AnyActor>(app: Runtime<A>): Snapshot<A> => {
  const { start, entries } = logOf(app);
  return Snapshot.replay(
    app.actor,
    Snapshot.load(app.actor, Snapshot.save(app.actor, start)),
    entries,
  );
};

export const outcome = (app: Runtime<any>, index: number) =>
  Runtime.make(app.actor, {
    snapshot: seek(app, index === 0 ? null : index - 1),
    mode: 'snapshot',
  }).apply(logOf(app).entries[index]!).outcome;

export const send = (
  app: Runtime<any>,
  text: string,
  message: { readonly _tag: string; readonly [field: string]: unknown },
  from?: From,
): Sent => app.at(to(app, text))?.send(message as never, from) ?? 'refused';

export const stop = (app: Runtime<any>) => Effect.promise(() => app.stop());

export const start = (app: Runtime<any>) => Effect.promise(() => app.start());

export const fork = (app: Runtime<any>, index: number | null) =>
  Effect.promise(() => {
    const kept = logOf(app);
    const snapshot = seek(app, index);
    kept.entries.splice(index === null ? 0 : index + 1);
    return app.restore(snapshot);
  });

export const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

export const timed = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(Effect.provide(TestClock.layer())),
  );

export const started = Effect.suspend(() =>
  scoped(Auth, { layer: ServerLive }),
);

export const Counter = Actor.define('Counter', {
  model: Schema.Struct({ count: Schema.Number }),
  message: Schema.TaggedUnion({ Bumped: {} }),
}).build({
  init: () => ({ model: { count: 0 } }),
  on: { Bumped: (_, { model }) => ({ model: { count: model.count + 1 } }) },
});

export const Board = Actor.define('Board', {}).build({
  children: { left: Actor.child(Counter), right: Actor.child(Counter) },
});

export const heard: Array<string> = [];

export const ring = Command.make('ring', {
  run: () =>
    Effect.sleep('1 second').pipe(Effect.as({ _tag: 'Rang' as const })),
});

export const Timer = Actor.define('Timer', {
  model: Schema.Struct({
    chunks: Schema.Array(Schema.Number),
    streaming: Schema.Boolean,
  }),
  message: Schema.TaggedUnion({
    Wait: {},
    Both: {},
    Rang: {},
    Stream: {},
    Chunk: { n: Schema.Number },
    Streamed: {},
  }),
}).build({
  init: () => ({ model: { chunks: [], streaming: false } }),
  on: {
    Wait: () => ({ command: ring() }),
    Both: () => ({ command: [ring(), ring()] }),
    Rang: () => ({}),
    Stream: (_, { model }) => ({ model: { ...model, streaming: true } }),
    Chunk: ({ n }, { model }) => ({
      model: { ...model, chunks: [...model.chunks, n] },
    }),
    Streamed: (_, { model }) => ({ model: { ...model, streaming: false } }),
  },
  workers: {
    stream: {
      while: ({ model }) => model.streaming,
      run: (self) =>
        Effect.forEach(
          [1, 2, 3],
          (n) =>
            Effect.sleep('10 millis').pipe(
              Effect.andThen(self.send({ _tag: 'Chunk', n })),
            ),
          { discard: true },
        ).pipe(Effect.andThen(self.send({ _tag: 'Streamed' }))),
    },
  },
});

export const Metronome = Actor.define('Metronome', {
  state: Schema.TaggedUnion({ Running: {}, Resting: {} }),
  model: Schema.Struct({ beats: Schema.Number }),
  message: Schema.TaggedUnion({ Beat: {}, Rest: {}, Ping: {}, Pong: {} }),
}).build({
  init: () => ({ model: { beats: 0 }, state: { _tag: 'Running' } }),
  on: {
    Ping: () => ({
      command: Command.make('pong', {
        run: () =>
          Effect.sleep('1 second').pipe(
            Effect.tap(() => Effect.sync(() => heard.push('pong'))),
            Effect.as({ _tag: 'Pong' as const }),
          ),
      })(),
    }),
    Pong: () => ({}),
  },
  workers: {
    alive: {
      run: () =>
        Effect.addFinalizer(() => Effect.sync(() => heard.push('gone'))).pipe(
          Effect.andThen(Effect.never),
        ),
    },
  },
  states: {
    Running: {
      on: {
        Beat: (_, { model }) => ({ model: { beats: model.beats + 1 } }),
        Rest: () => ({ state: { _tag: 'Resting' } }),
      },
      workers: {
        beat: {
          run: (self) =>
            Effect.addFinalizer(() =>
              Effect.sync(() => heard.push('rested')),
            ).pipe(
              Effect.andThen(
                Effect.sleep('100 millis').pipe(
                  Effect.tap(() => Effect.sync(() => heard.push('beat'))),
                  Effect.andThen(self.send({ _tag: 'Beat' })),
                  Effect.forever,
                ),
              ),
            ),
        },
      },
    },
  },
});

export const Uploads = Actor.define('Uploads', {
  model: Schema.Struct({
    uploads: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        status: Schema.Literals(['Uploading', 'Done', 'Cancelled']),
        progress: Schema.Number,
      }),
    ),
  }),
  message: Schema.TaggedUnion({
    Started: { id: Schema.String },
    Progressed: { id: Schema.String, progress: Schema.Number },
    Finished: { id: Schema.String },
    Cancelled: { id: Schema.String },
  }),
}).build({
  init: () => ({ model: { uploads: [] } }),
  on: {
    Started: ({ id }, { model }) => ({
      model: {
        uploads: [...model.uploads, { id, status: 'Uploading', progress: 0 }],
      },
    }),
    Progressed: ({ id, progress }, { model }) => ({
      model: {
        uploads: model.uploads.map((u) =>
          u.id === id ? { ...u, progress } : u,
        ),
      },
    }),
    Finished: ({ id }, { model }) => ({
      model: {
        uploads: model.uploads.map((u) =>
          u.id === id ? { ...u, status: 'Done' } : u,
        ),
      },
    }),
    Cancelled: ({ id }, { model }) => ({
      model: {
        uploads: model.uploads.map((u) =>
          u.id === id ? { ...u, status: 'Cancelled' } : u,
        ),
      },
    }),
  },
  workers: {
    upload: {
      each: ({ model }) =>
        model.uploads.filter((u) => u.status === 'Uploading').map((u) => u.id),
      run: (self, id) =>
        Effect.addFinalizer(() =>
          Effect.sync(() => heard.push(`closed ${id}`)),
        ).pipe(
          Effect.andThen(
            Effect.forEach(
              [50, 100],
              (progress) =>
                Effect.sleep('10 millis').pipe(
                  Effect.andThen(
                    self.send({ _tag: 'Progressed', id, progress }),
                  ),
                ),
              { discard: true },
            ),
          ),
          Effect.andThen(self.send({ _tag: 'Finished', id })),
        ),
    },
  },
});

export const Once = Actor.define('Once', {
  model: Schema.Struct({ on: Schema.Boolean, runs: Schema.Number }),
  message: Schema.TaggedUnion({ On: {}, Off: {}, Ran: {}, Late: {} }),
}).build({
  init: () => ({ model: { on: false, runs: 0 } }),
  on: {
    On: (_, { model }) => ({ model: { ...model, on: true } }),
    Off: (_, { model }) => ({ model: { ...model, on: false } }),
    Ran: (_, { model }) => ({ model: { ...model, runs: model.runs + 1 } }),
    Late: () => ({}),
  },
  workers: {
    once: {
      while: ({ model }) => model.on,
      run: (self) =>
        Effect.addFinalizer(() => self.send({ _tag: 'Late' })).pipe(
          Effect.andThen(self.send({ _tag: 'Ran' })),
        ),
    },
  },
});

export const Alarm = Actor.define('Alarm', {
  model: Schema.Struct({ ringAt: Schema.NullOr(Schema.Number) }),
  message: Schema.TaggedUnion({ Set: {}, Rang: {} }),
}).build({
  init: () => ({ model: { ringAt: null } }),
  on: {
    Set: (_, { at }) => ({ model: { ringAt: at + 1000 } }),
    Rang: () => ({ model: { ringAt: null } }),
  },
  workers: {
    ring: {
      while: ({ model }) => model.ringAt !== null,
      run: (self) =>
        Effect.gen(function* () {
          const { model } = yield* self.get;
          const left = model.ringAt! - (yield* self.now);
          yield* Effect.sleep(Duration.millis(left));
          yield* self.send({ _tag: 'Rang' });
        }),
    },
  },
});
