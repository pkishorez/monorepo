import { Effect, Layer, type Scope, Stream } from 'effect';
import { HttpRouter } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import {
  client as overPort,
  server as serveOver,
} from '@kestack/rpc-toolkit/rpc/message-port';
import type { ModelChoice } from '@kestack/connect-plugin-contract/shared';
import { Memory } from '@kestack/std-toolkit/db/memory';
import type {
  ActionsOf,
  AnyDefinition,
  ComputerClient,
} from '@kestack/connect-plugin-contract';
import { failedChecks } from './checks.js';
import type { KitServices, PluginServer } from './server.js';
import { mcpRoutes, rpcHandlers, started, toolHandlers } from './server.js';
import {
  type AppsAt,
  AppsAway,
  cleanPath,
  FileFailed,
  type FilesService,
  filesUrl,
} from './services.js';

export interface Tested<D extends AnyDefinition> {
  readonly client: ComputerClient<ActionsOf<D>>;
  readonly protocol: Layer.Layer<RpcClient.Protocol>;
  readonly tool: (
    name: string,
    params: object,
  ) => Effect.Effect<unknown, unknown>;
  readonly mcp: (request: Request) => Promise<Response>;
  readonly checks: Effect.Effect<ReadonlyArray<string>>;
  readonly lines: () => ReadonlyArray<string>;
  readonly files: () => ReadonlyArray<string>;
}

const joined = (chunks: ReadonlyArray<Uint8Array>) => {
  const all = new Uint8Array(
    chunks.reduce((size, { length }) => size + length, 0),
  );
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.length;
  }
  return all;
};

const memoryFiles = (computer: string) => {
  const kept = new Map<string, Uint8Array>();
  const missing = (path: string) =>
    new FileFailed({ path, why: 'there is no such file' });
  const service: FilesService = {
    write: (path, data) =>
      Effect.gen(function* () {
        const at = yield* cleanPath(path);
        kept.set(
          at,
          data instanceof Uint8Array
            ? new Uint8Array(data)
            : joined(Array.from(yield* Stream.runCollect(data))),
        );
      }),
    read: (path) =>
      Stream.unwrap(
        Effect.flatMap(cleanPath(path), (at) => {
          const bytes = kept.get(at);
          return bytes === undefined
            ? Effect.fail(missing(path))
            : Effect.succeed(Stream.make(bytes));
        }),
      ),
    remove: (path) =>
      Effect.flatMap(cleanPath(path), (at) =>
        kept.delete(at) ? Effect.void : Effect.fail(missing(path)),
      ),
    list: (folder = '') =>
      Effect.sync(() =>
        [...kept.keys()]
          .filter((path) => folder === '' || path.startsWith(`${folder}/`))
          .sort(),
      ),
    url: (path) => filesUrl(computer, path),
  };
  return { service, kept };
};

const overChannel = (definition: AnyDefinition, handlers: Layer.Layer<any>) =>
  Layer.effectContext(
    Effect.gen(function* () {
      const { port1, port2 } = yield* Effect.acquireRelease(
        Effect.sync(() => new MessageChannel()),
        ({ port1: one, port2: two }) =>
          Effect.sync(() => {
            one.close();
            two.close();
          }),
      );
      yield* Layer.build(
        serveOver(definition.rpc, port2).pipe(
          Layer.provide(handlers),
        ) as Layer.Layer<never>,
      );
      return yield* Layer.build(overPort(definition.rpc, port1));
    }),
  );

export const test = <D extends AnyDefinition, S = never>(
  definition: D,
  plugin: PluginServer<D, S>,
  options: {
    readonly computer?: string;
    readonly apps?: AppsAt;
    readonly models?: ReadonlyArray<ModelChoice>;
    readonly layer?: Layer.Layer<NoInfer<S>, unknown, KitServices<NoInfer<D>>>;
  } = {},
): Effect.Effect<Tested<D>, unknown, Scope.Scope> =>
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    const lines: Array<string> = [];
    const files = memoryFiles(options.computer ?? 'test');
    const context = yield* started(
      plugin as PluginServer,
      {
        tables: {
          open: (table) =>
            Layer.buildWithScope(Memory.bind(table).layer, scope),
        },
        files: files.service,
        status: {
          line: (text) => Effect.sync(() => void lines.push(text)),
        },
        apps: {
          mcp:
            options.apps === undefined
              ? Effect.fail(new AppsAway({ why: 'this test has no apps' }))
              : Effect.succeed(options.apps),
        },
        models: { list: Effect.succeed(options.models ?? []) },
      },
      options.layer,
    );
    const handlers = Layer.succeedContext(
      yield* Layer.build(rpcHandlers(plugin as PluginServer, context)),
    );
    const protocol = overChannel(definition, handlers);
    const client = yield* RpcClient.make(definition.rpc).pipe(
      Effect.provideContext(yield* Layer.build(protocol)),
    );
    const toolkit = yield* (
      definition.toolkit as unknown as Effect.Effect<
        {
          readonly handle: (
            name: string,
            params: object,
          ) => Effect.Effect<
            Stream.Stream<{ readonly result: unknown }, unknown>,
            unknown
          >;
        },
        never,
        never
      >
    ).pipe(
      Effect.provideContext(
        yield* Layer.build(toolHandlers(plugin as PluginServer, context)),
      ),
    );
    const web = HttpRouter.toWebHandler(
      mcpRoutes(
        plugin as PluginServer,
        toolHandlers(plugin as PluginServer, context),
      ),
      { disableLogger: true },
    );
    yield* Effect.addFinalizer(() => Effect.promise(web.dispose));
    return {
      mcp: (request) => web.handler(request),
      client: client as unknown as ComputerClient<ActionsOf<D>>,
      protocol,
      tool: (name, params) =>
        toolkit.handle(name, params).pipe(
          Effect.flatMap(Stream.runLast),
          Effect.map((last) =>
            last._tag === 'Some' ? last.value.result : undefined,
          ),
        ),
      checks: failedChecks(plugin.checks),
      lines: () => [...lines],
      files: () => [...files.kept.keys()].sort(),
    };
  });
