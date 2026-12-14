import { Effect, Layer, Schema, Stream } from 'effect';
import type { Scope } from 'effect';
import { ReplicaMemory } from '../../../storage/memory.js';
import { Replica } from '../../../index.js';
import { Partition, Sync } from '../../tables/index.js';

export const Task = Schema.Struct({
  id: Schema.String,
  projectId: Schema.String,
  title: Schema.String,
  updatedAt: Schema.Number,
});
export type Task = typeof Task.Type;

export const Todo = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  done: Schema.Boolean,
});
export type Todo = typeof Todo.Type;

export const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
});
export type Computer = typeof Computer.Type;

export const Profile = Schema.Struct({ name: Schema.String });
export const Billing = Schema.Struct({ plan: Schema.String });

export const RootGroup = Replica.root();
export const AccountGroup = RootGroup.child('account');
export const ComputerGroup = AccountGroup.child('computer');

export const task = (
  id: string,
  projectId: string,
  updatedAt: number,
): Task => ({
  id,
  projectId,
  title: id,
  updatedAt,
});

export const makeServer = () => {
  const server = {
    tasks: [
      task('a', 'p1', 1),
      task('b', 'p1', 2),
      task('c', 'p2', 3),
    ] as Array<Task>,
    computers: new Map<string, Array<Computer>>([
      [
        'acct',
        [
          { id: 'mac', name: 'Mac' },
          { id: 'pc', name: 'PC' },
        ],
      ],
      ['other', [{ id: 'mini', name: 'Mini' }]],
    ]),
    todos: new Map<string, Array<Todo>>([
      [
        'mac',
        [
          { id: 't1', title: 'Plan', done: false },
          { id: 't2', title: 'Done', done: true },
        ],
      ],
      ['pc', [{ id: 't3', title: 'Ship', done: false }]],
      ['mini', [{ id: 't4', title: 'Tidy', done: false }]],
    ]),
    plans: new Map<string, string>([['jan', 'pro']]),
    failing: false,
    asked: [] as Array<string>,
    gate: null as Promise<void> | null,
  };
  const fetched = <A>(name: string, value: () => A) =>
    Effect.promise(() => server.gate ?? Promise.resolve()).pipe(
      Effect.andThen(
        Effect.suspend(() => {
          server.asked.push(name);
          return server.failing
            ? Effect.fail(new Error(`${name} is down`))
            : Effect.sync(value);
        }),
      ),
    );

  const Tasks = Replica.collection('tasks', {
    group: AccountGroup,
    schema: Task,
    id: 'id',
    version: (row) => row.updatedAt,
    gcTime: 0,
    partitions: [
      Partition.by(['projectId'], ({ projectId }) =>
        Sync.snapshot<Task>({
          fetch: () =>
            fetched(`tasks:${projectId}`, () =>
              server.tasks.filter((row) => row.projectId === projectId),
            ),
        }),
      ),
    ],
  });

  const Computers = Replica.collection('computers', {
    group: AccountGroup,
    schema: Computer,
    id: 'id',
    gcTime: 0,
    sync: ({ account }) =>
      Sync.snapshot({
        fetch: () =>
          fetched(
            `computers:${account}`,
            () => server.computers.get(account) ?? [],
          ),
      }),
  });

  const Todos = Replica.collection('todos', {
    group: ComputerGroup,
    schema: Todo,
    id: 'id',
    gcTime: 0,
    sync: ({ computer }) =>
      Sync.snapshot({
        fetch: () =>
          fetched(`todos:${computer}`, () => server.todos.get(computer) ?? []),
      }),
  });

  const CurrentProfile = Replica.single('profile', {
    group: AccountGroup,
    schema: Profile,
    gcTime: 0,
    staleTime: '1 hour',
    fetch: ({ account }) =>
      fetched(`profile:${account}`, () => ({ name: `Name of ${account}` })),
  });

  const BillingSummary = Replica.single('billing', {
    group: AccountGroup,
    args: Schema.Struct({ month: Schema.String }),
    schema: Billing,
    gcTime: 0,
    fetch: ({ month }) =>
      fetched(`billing:${month}`, () => ({
        plan: server.plans.get(month) ?? 'free',
      })),
  });

  const layer = Layer.mergeAll(
    Tasks.layer,
    Computers.layer,
    Todos.layer,
    CurrentProfile.layer,
    BillingSummary.layer,
  ).pipe(Layer.provideMerge(ReplicaMemory.layer()));

  return {
    server,
    Tasks,
    Computers,
    Todos,
    CurrentProfile,
    BillingSummary,
    layer,
  };
};

export const tick = Effect.promise(
  () => new Promise<void>((resolve) => setTimeout(resolve, 1)),
);

export const eventually = (check: () => void, tries = 300) =>
  Effect.gen(function* () {
    let last: unknown;
    for (let at = 0; at < tries; at++) {
      try {
        check();
        return;
      } catch (error) {
        last = error;
      }
      yield* tick;
    }
    throw last;
  });

export const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect) as Effect.Effect<A>);

export const follow = <A, R>(stream: Stream.Stream<A, never, R>) =>
  Effect.gen(function* () {
    const seen: Array<A> = [];
    yield* Effect.forkScoped(
      Stream.runForEach(stream, (value) => Effect.sync(() => seen.push(value))),
    );
    return { seen, last: () => seen.at(-1) };
  });
