import { Effect, Layer, type Scope } from 'effect';
import type { RpcClient, Rpc } from 'effect/rpc';
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import type { StdTableService } from '@kestack/std-toolkit/db';
import { IDB } from '@kestack/std-toolkit/db/idb';
import {
  type PluginCannotRun,
  PluginHost,
  type PluginServer,
  type PluginTableSource,
} from './plugin.js';

export interface InTabOptions {
  readonly database: string;
  readonly table?: <Name extends string>(
    source: PluginTableSource<Name>,
  ) => Layer.Layer<StdTableService<Name>>;
  readonly onStep?: (step: string) => void;
}

const inIndexedDb =
  (database: string) =>
  <Name extends string>(source: PluginTableSource<Name>) =>
    IDB.make(source, {
      database: IDB.database({ databaseName: database }),
      storeName: source.logicalName,
      mode: 'disposable',
    }).layer;

export const inTab = <Rpcs extends Rpc.Any, S, E>(
  server: PluginServer<Rpcs, S, E>,
  options: InTabOptions,
): Effect.Effect<
  Layer.Layer<RpcClient.Protocol>,
  E | PluginCannotRun,
  Scope.Scope
> =>
  Effect.gen(function* () {
    yield* Effect.logDebug(
      `kestack-fake: the ${server.contract.name} Plugin Server runs in this tab`,
    );
    const host = PluginHost.of({
      name: server.contract.name,
      folders: null,
      table: options.table ?? inIndexedDb(options.database),
      step: (text) => Effect.sync(() => options.onStep?.(text)),
    });
    const services = yield* Layer.build(
      server.services.pipe(Layer.provide(Layer.succeed(PluginHost, host))),
    );
    const handlers = yield* Layer.build(
      server.api.pipe(Layer.provide(Layer.succeedContext(services))),
    );
    return inProcess(server.contract.api, Layer.succeedContext(handlers));
  });
