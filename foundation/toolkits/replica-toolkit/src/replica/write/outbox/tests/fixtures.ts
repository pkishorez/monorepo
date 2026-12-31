import { Cause, Duration, Effect, Exit, Layer, Schema, Scope } from 'effect';
import type { ReplicaStorage } from '../../../../contract/index.js';
import { Replica, ReplicaOffline, RetryAfter } from '../../../../index.js';
import type { RowSync } from '../../../tables/index.js';
import { AccountGroup, Refused, Todos, live } from '../../tests/fixtures.js';

export const Chats = Replica.collection('chats', {
  group: AccountGroup,
  schema: Schema.Struct({
    id: Schema.String,
    title: Schema.String,
    lines: Schema.Array(Schema.Struct({ id: Schema.String })),
  }),
  id: 'id',
});

export const Profile = Replica.single('profile', {
  group: AccountGroup,
  schema: Schema.Struct({ name: Schema.String, visits: Schema.Number }),
});

export interface Sent {
  readonly name: string;
  readonly id: string;
  readonly key: string;
}

export type Answer = Effect.Effect<void, ReplicaOffline | Refused>;

export const makeServer = () => ({
  sent: [] as Array<Sent>,
  answer: (_sent: Sent): Answer => Effect.void,
});
export type Server = ReturnType<typeof makeServer>;

export const offline: Answer = Effect.fail(new ReplicaOffline({}));
export const refused: Answer = Effect.fail(new Refused());

const TodoArgs = Schema.Struct({ id: Schema.String, title: Schema.String });

export const makeMutations = (server: Server) => {
  const send = (name: string, key: string, id: string) =>
    Effect.suspend(() => {
      const sent = { name, id, key };
      server.sent.push(sent);
      return server.answer(sent);
    });
  const at = { account: 'a1' };
  const Create = Replica.mutation('Create', {
    queue: ({ id }) => `todo/${id}`,
    requires: { todos: Todos },
    args: TodoArgs,
    optimistic: (todo, { todos }) => todos.at(at).insert(todo),
    run: (todo, { id }) =>
      Effect.as(send('Create', `${todo.id}:${todo.title}`, id), todo),
    commit: (todo, _args, { todos }) => todos.at(at).upsert([todo]),
  });
  const Rename = Replica.mutation('Rename', {
    queue: ({ id }) => `todo/${id}`,
    requires: { todos: Todos },
    args: TodoArgs,
    optimistic: ({ id, title }, { todos }) =>
      todos.at(at).update(id, (draft) => {
        draft.title = title;
      }),
    run: (todo, { id }) =>
      Effect.as(send('Rename', `${todo.id}:${todo.title}`, id), todo),
    commit: (todo, _args, { todos }) => todos.at(at).upsert([todo]),
  });
  const Remove = Replica.mutation('Remove', {
    queue: ({ id }) => `todo/${id}`,
    requires: { todos: Todos },
    args: Schema.Struct({ id: Schema.String }),
    optimistic: ({ id }, { todos }) => todos.at(at).delete(id),
    run: (todo, { id }) => send('Remove', todo.id, id),
    commit: (_result, { id }, { todos }) => todos.at(at).remove([id]),
  });
  return { Create, Rename, Remove };
};
export type Mutations = ReturnType<typeof makeMutations>;

export const tables = Layer.mergeAll(Todos.layer, Chats.layer, Profile.layer);

export interface Tab {
  readonly use: <A, E>(effect: Effect.Effect<A, E, any>) => Effect.Effect<A, E>;
  readonly close: Effect.Effect<void>;
}

export const openTab = (
  storage: Layer.Layer<ReplicaStorage>,
  outbox: Layer.Layer<never, never, any>,
  retryAfter: Duration.Duration = Duration.seconds(30),
): Effect.Effect<Tab, never, Scope.Scope> =>
  Effect.gen(function* () {
    const scope = yield* Effect.acquireRelease(Scope.make(), (made, exit) =>
      Scope.close(made, exit),
    );
    const app = outbox.pipe(
      Layer.provideMerge(tables),
      Layer.provideMerge(storage),
      Layer.provideMerge(Layer.succeed(RetryAfter, retryAfter)),
    ) as Layer.Layer<any>;
    const context = yield* Layer.buildWithScope(app, scope);
    return {
      use: (effect) =>
        Effect.provideContext(
          Effect.provideService(effect, Scope.Scope, scope),
          context,
        ) as never,
      close: Scope.close(scope, Exit.void),
    };
  });

export const todosIn = (tab: Tab) =>
  Effect.gen(function* () {
    const todos = yield* Todos;
    return yield* live<{
      readonly id: string;
      readonly title: string;
      readonly $sync: RowSync;
    }>(todos.at({ account: 'a1' }));
  }).pipe(tab.use);

export const statuses = (
  tab: Tab,
  mutations: ReadonlyArray<Mutations[keyof Mutations]>,
) =>
  Effect.map(tab.use(Replica.transactions(mutations).effect.snapshot), (list) =>
    list.map((tx) => `${tx._tag} ${tx.status}`),
  );

export const messageIn = (exit: Exit.Exit<unknown, unknown>) =>
  Exit.isFailure(exit)
    ? (Cause.squash(exit.cause) as { readonly message?: string }).message
    : undefined;

export const until = (check: Effect.Effect<boolean>) =>
  Effect.gen(function* () {
    for (let tries = 0; tries < 500; tries++) {
      if (yield* check) return;
      yield* Effect.promise(() => new Promise((done) => setTimeout(done, 1)));
    }
    throw new Error('it never came true');
  });
