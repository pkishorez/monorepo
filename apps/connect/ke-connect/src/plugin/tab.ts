import { Effect, Layer, type Scope, Stream } from 'effect';
import type { RpcClient } from 'effect/rpc';
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import type { StdTableService } from '@kestack/std-toolkit/db';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { assetsPath } from '../http/link/contract/index.js';
import type { Directory } from '../server/rpc/host/contract/index.js';
import {
  type AnyPluginServer,
  assetsAt,
  PluginHost,
  type PluginTableSource,
} from './plugin.js';

export interface InTabOptions {
  readonly database: string;
  readonly table?: <Name extends string>(
    source: PluginTableSource<Name>,
  ) => Layer.Layer<StdTableService<Name>>;
  readonly onStarting?: (line: string) => void;
  readonly directory?: Stream.Stream<Directory>;
  readonly assets?: string;
}

const NO_DIRECTORY: Directory = { computers: [] };

const inIndexedDb =
  (database: string) =>
  <Name extends string>(source: PluginTableSource<Name>) =>
    IDB.make(source, {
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
        PluginHost,
        PluginHost.of({
          table: (source) => Layer.buildWithScope(tableOf(source), scope),
          starting: (line) => Effect.sync(() => options.onStarting?.(line)),
          directory:
            options.directory ??
            Stream.concat(Stream.make(NO_DIRECTORY), Stream.never),
          assets: assetsAt(
            options.assets ?? assetsPath('tab', contract.name, 'default'),
            () => [],
          ),
        }),
      ),
    );
    const handlers = yield* Layer.build(contract.api.toLayer(made.api));
    return inProcess(contract.api, Layer.succeedContext(handlers));
  });
