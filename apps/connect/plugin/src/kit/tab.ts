import { Effect, Layer, type Scope, Stream } from 'effect';
import type { RpcClient } from 'effect/rpc';
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import {
  client as overPort,
  server as serveOver,
} from '@kestack/rpc-toolkit/rpc/message-port';
import type { StdTableService } from '@kestack/std-toolkit/db';
import { IDB } from '@kestack/std-toolkit/db/idb';
import {
  type AnyPluginServer,
  assetsPath,
  ConnectServerHost,
  type Directory,
  Plugin,
  type PluginTableSource,
  type StatusKind,
} from '../contract/index.js';
import { assetsAt } from './assets.js';

export interface InTabOptions {
  readonly database: string;
  readonly table?: <Name extends string>(
    source: PluginTableSource<Name>,
  ) => Layer.Layer<StdTableService<Name>>;
  readonly onStatus?: (text: string, kind: StatusKind) => void;
  readonly directory?: Stream.Stream<Directory>;
  readonly assets?: string;
  readonly wire?: 'in-process' | 'json';
}

const NO_DIRECTORY: Directory = { computers: [] };

const inIndexedDb =
  (database: string) =>
  <Name extends string>(source: PluginTableSource<Name>) =>
    IDB.bind(source, {
      database: IDB.database({ databaseName: database }),
      storeName: source.logicalName,
      mode: 'disposable',
    }).layer;

export const inTab = (
  server: AnyPluginServer,
  options: InTabOptions,
): Effect.Effect<Layer.Layer<RpcClient.Protocol>, unknown, Scope.Scope> =>
  Effect.gen(function* () {
    const { contract } = server;
    yield* Effect.logDebug(
      `kestack-fake: the ${contract.name} Plugin Server runs in this tab`,
    );
    const scope = yield* Effect.scope;
    const tableOf = options.table ?? inIndexedDb(options.database);
    const made = yield* server.make.pipe(
      Effect.provideService(
        ConnectServerHost,
        Plugin.hostFor(server, {
          table: (source) => Layer.buildWithScope(tableOf(source), scope),
          status: (text, kind) =>
            Effect.sync(() => options.onStatus?.(text, kind)),
          directory:
            options.directory ??
            Stream.concat(Stream.make(NO_DIRECTORY), Stream.never),
          assets: assetsAt(
            options.assets ?? assetsPath('tab', contract.name),
            () => [],
          ),
        }),
      ),
    );
    const handlers = Layer.succeedContext(
      yield* Layer.build(contract.api.toLayer(made.api)),
    );
    if (options.wire !== 'json') return inProcess(contract.api, handlers);
    return Layer.effectContext(
      Effect.gen(function* () {
        const { port1, port2 } = yield* Effect.acquireRelease(
          Effect.sync(() => new MessageChannel()),
          ({ port1: one, port2: two }) =>
            Effect.sync(() => {
              one.close();
              two.close();
            }),
        );
        const served = serveOver(contract.api, port2).pipe(
          Layer.provide(handlers),
        ) as Layer.Layer<never>;
        yield* Layer.build(served);
        return yield* Layer.build(overPort(contract.api, port1));
      }),
    );
  });
