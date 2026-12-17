import { Context, Effect, Layer, Schema, Stream } from 'effect';
import { Actor, Runtime } from '@kestack/kabuki';
import type { SQLitePool } from '@kestack/std-toolkit/db/sqlite/opfs';
import { testOrigin } from '@kestack/std-toolkit/db/sqlite/opfs/testing';
import {
  HostRefused,
  type Insets,
  noPhone,
  zeroInsets,
} from '@kestack/connect-host-contract';
import { Plugin, Host, Replica, Transports } from '@kestack/connect-plugin/ui';
import {
  fakeHere,
  hostOver,
  kitLayer,
  memoryDevice,
  poolDevice,
} from '@kestack/connect-plugin-ui/testing';
import {
  type Agents,
  agentsLayer,
  Away,
  type Cloud,
  cloudLayer,
  makeBoard,
  type Phone,
  Place,
  serveHost,
  SignIns,
} from '@kestack/connect-hub/testing';
import { TodosPlugin } from '../../plugins/todos/src/plugin.ts';
import { TodosOn } from '../../plugins/todos/src/ui/actor-todos/logic/index.ts';
import { TodoRows } from '../../plugins/todos/src/ui/replica/index.ts';

export const todos = Plugin.client(TodosPlugin);

export const AddTodo = Replica.mutation('DevAddTodo', {
  requires: { todos: TodoRows },
  args: Schema.Struct({ computer: Schema.String, title: Schema.String }),
  optimistic: ({ computer, title }, handles) =>
    handles.todos.at({ computer }).insert({
      id: crypto.randomUUID(),
      title,
      done: false,
      createdAt: Date.now(),
    }),
  run: ({ computer, title }) => todos.on(computer).add_todo({ title }),
  commit: (todo, { computer }, handles) =>
    handles.todos.at({ computer }).insert([todo]),
});

export const followTodos = (computer: string) =>
  Actor.define('DevTodos', {
    requires: Replica.requires(TodosOn),
    data: { todos: TodosOn.data },
  }).build({
    data: { todos: TodosOn.read(() => ({ computer })) },
  });

const inBrowserAt = (connect: string) =>
  Layer.mergeAll(
    Layer.succeed(Place, Place.of({ phone: null, connect })),
    Layer.succeed(SignIns, SignIns.of({ bearer: () => Effect.succeed(null) })),
  );

export const hubCloudLayer = (connect: string) =>
  cloudLayer.pipe(Layer.provide(inBrowserAt(connect)));

export const hubAgentsLayer = (connect: string) =>
  agentsLayer.pipe(Layer.provide(inBrowserAt(connect)));

export const noPhoneHere: Phone['Service'] = {
  offers: Effect.succeed(noPhone),
  state: () =>
    Stream.concat(
      Stream.make({ offers: noPhone, downloads: [] }),
      Stream.never,
    ),
  feel: () => Effect.void,
  notify: () => Effect.void,
  download: () => Effect.fail(new HostRefused({ why: 'No phone here.' })),
  readDownload: () => Effect.fail(new HostRefused({ why: 'No phone here.' })),
  removeDownload: () => Effect.void,
  openLink: () => Effect.fail(new HostRefused({ why: 'No phone here.' })),
  saveFile: () => Effect.fail(new HostRefused({ why: 'No phone here.' })),
  shared: Stream.never,
  taken: () => Effect.void,
  keepAccounts: () => Effect.void,
  keepComputers: () => Effect.void,
  tapped: Stream.never,
  shown: Effect.void,
};

const away = () =>
  Effect.fail(new Away({ why: 'No agents here.', tooOld: false }));

export const noAgentsHere = {
  providers: away,
  setAgent: away,
  models: away,
  setModels: away,
  keys: away,
  setKey: away,
  removeKey: away,
  chats: away,
  start: () => Stream.fail(new Away({ why: 'No agents here.', tooOld: false })),
  send: () => Stream.fail(new Away({ why: 'No agents here.', tooOld: false })),
  open: () => Stream.fail(new Away({ why: 'No agents here.', tooOld: false })),
  respond: away,
  cancel: away,
  notes: away,
  attention: () => Stream.never,
} as unknown as Agents['Service'];

export interface Space {
  readonly insets: Insets;
  readonly screen: Insets;
  readonly keyboard: number;
}

export interface FrameOptions {
  readonly plugin: string;
  readonly account: string;
  readonly cloud: Cloud['Service'];
  readonly local?: boolean;
  readonly agents?: Agents['Service'];
  readonly signedIn?: Stream.Stream<ReadonlyArray<string>>;
  readonly space?: Stream.Stream<Space>;
  readonly pool?: SQLitePool;
}

const channel = Effect.acquireRelease(
  Effect.sync(() => new MessageChannel()),
  ({ port1, port2 }) =>
    Effect.sync(() => {
      port1.close();
      port2.close();
    }),
);

export const openFrame = (options: FrameOptions) =>
  Effect.gen(function* () {
    const { port1, port2 } = yield* channel;
    const at = { plugin: options.plugin, account: options.account };
    const board = yield* makeBoard;
    yield* Layer.build(
      serveHost(port2, {
        at,
        local: options.local ?? false,
        cloud: options.cloud,
        phone: noPhoneHere,
        agents: options.agents ?? noAgentsHere,
        board,
        around: {
          space: Stream.concat(
            options.space ??
              Stream.make({
                insets: zeroInsets,
                screen: zeroInsets,
                keyboard: 0,
              }),
            Stream.never,
          ),
          theme: Stream.concat(
            Stream.make({ theme: 'light' as const }),
            Stream.never,
          ),
        },
        signedIn: options.signedIn ?? Stream.never,
      }) as Layer.Layer<never>,
    );
    const hostLayer = Layer.succeed(
      Host,
      Context.get(yield* Layer.build(hostOver(port1)), Host),
    );
    const host = Context.get(yield* Layer.build(hostLayer), Host);
    const storage = yield* host.storage;
    const pool =
      storage === 'persistent'
        ? (options.pool ?? testOrigin().open().pool)
        : null;
    const device = pool === null ? memoryDevice() : poolDevice(pool);
    const kit = yield* Layer.build(
      kitLayer({
        account: options.account,
        collections: [TodoRows],
        device,
        here: fakeHere(),
        host: hostLayer,
      }).pipe(
        Layer.provideMerge(Transports.host.pipe(Layer.provide(hostLayer))),
      ),
    );
    return {
      at,
      board,
      host,
      kit,
      storage,
      device,
      kept: () =>
        pool === null
          ? Effect.succeed([] as ReadonlyArray<string>)
          : Effect.map(pool.files, (files) => [...files].sort()),
      follow: (computer: string) =>
        Runtime.scoped(followTodos(computer), {
          layer: Layer.succeedContext(kit),
        }),
    };
  });

export type Frame = Effect.Success<ReturnType<typeof openFrame>>;

export const titlesIn = (
  value: { readonly _tag: string; readonly value?: unknown } | undefined,
) =>
  value === undefined || value._tag === 'Pending'
    ? null
    : ((value.value ?? []) as ReadonlyArray<{ readonly title: string }>)
        .map(({ title }) => title)
        .sort();
