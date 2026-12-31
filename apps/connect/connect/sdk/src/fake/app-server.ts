import { Effect, Layer } from 'effect';
import type { FileSystem, Path } from 'effect';
import { FetchHttpClient } from 'effect/http';
import type { HttpPlatform } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import { FakeWorld } from '@kestack/kabuki/fake';
import { net, netHttpServerLayer } from '@kestack/rpc-toolkit/rpc/fake';
import type { Net } from '@kestack/rpc-toolkit/rpc/fake';
import { client } from '@kestack/rpc-toolkit/rpc/websocket';
import { Memory } from '@kestack/std-toolkit/memory';
import { askTool, askTools } from '../connect/index.ts';
import { APP_PATH, TOOLS_PATH } from '../app-contract/index.ts';
import type { AppParts } from '../app-contract/index.ts';
import type { AppServerDefinition, AppServerGiven } from '../server/define.ts';
import { serveApp } from '../server/run.ts';
import { fakeDisk } from './disk.ts';

const ADDRESS = '10.0.0.3';

const KEY = 'the-key';

/**
 * An App's real server, on its own, for a test of its handlers.
 *
 * `calls` asks it as its UI does, and `askTool` as an AI does, by the name of
 * one of its `tools`. It stops with its Scope.
 */
export const openAppServer = <Parts extends AppParts, Name extends string>(
  definition: AppServerDefinition<Parts, Name>,
  {
    dataFolder = '/data',
    disk = fakeDisk(),
    bindTable = (table) => ({
      layer: Memory.layer(table),
      setup: Effect.void,
    }),
    cardPage,
  }: {
    readonly dataFolder?: string;
    readonly disk?: Layer.Layer<
      FileSystem.FileSystem | Path.Path | HttpPlatform.HttpPlatform
    >;
    readonly bindTable?: AppServerGiven['bindTable'];
    readonly cardPage?: AppServerGiven['cardPage'];
  } = {},
) =>
  Effect.gen(function* () {
    const network = yield* Layer.build(FakeWorld.make([net]).layer);
    const onNetwork = Layer.succeedContext(network);
    yield* serveApp(
      definition,
      {
        disk,
        bindTable,
        cardPage,
        listen: (port) =>
          netHttpServerLayer(ADDRESS, port).pipe(
            Layer.provide(onNetwork as Layer.Layer<Net>),
          ),
      },
      { port: 80, key: KEY, dataFolder },
    );
    const { calls: group } = definition.contract;
    const line = yield* Layer.build(
      client(group, {
        url: `http://${ADDRESS}${APP_PATH}`,
        key: KEY,
        retryTransientErrors: false,
      }).pipe(Layer.provide(onNetwork)),
    );
    const calls = yield* RpcClient.make(group).pipe(
      Effect.provide(Layer.succeedContext(line)),
    );
    const address = { url: `http://${ADDRESS}${TOOLS_PATH}`, key: KEY };
    const http = FetchHttpClient.layer.pipe(Layer.provideMerge(onNetwork));
    const tools = yield* askTools(address).pipe(
      Effect.provide(http),
      Effect.orDie,
    );
    return {
      calls,
      tools,
      askTool: (name: string, args: Readonly<Record<string, unknown>> = {}) => {
        const tool = tools.find((one) => one.name === name);
        return tool === undefined
          ? Effect.die(new Error(`This App has no tool ${name}`))
          : askTool(address, tool, args).pipe(
              Effect.provide(http),
              Effect.orDie,
            );
      },
    };
  });
