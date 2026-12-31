import { Effect, Layer } from 'effect';
import { FetchHttpClient } from 'effect/http';
import type { HttpClient } from 'effect/http';
import { Processes } from '@kestack/cli-platform';
import { TOOLS_PATH } from '@kestack/connect-contracts/connect-server/for-app-server';
import { askPage, askTool, askTools } from '@kestack/connect-contracts/mcp';
import type { McpAddress } from '@kestack/connect-contracts/mcp';
import { AppKeys } from '../../app-keys/contract/index.ts';
import { AppNotReached, AppTools } from '../contract/index.ts';
import type { RunningApp } from '../contract/index.ts';

export const appToolsLayer = Layer.effect(AppTools)(
  Effect.gen(function* () {
    const keys = yield* AppKeys;
    const { host } = yield* Processes;
    const services = yield* Effect.context<HttpClient.HttpClient>();
    const asked = <A, E extends { readonly message: string }>(
      { id, start, port }: RunningApp,
      ask: (address: McpAddress) => Effect.Effect<A, E, HttpClient.HttpClient>,
    ) =>
      Effect.flatMap(keys.key({ id, start }), (key) =>
        ask({ url: `http://${host}:${port}${TOOLS_PATH}`, key }),
      ).pipe(
        Effect.mapError(
          ({ message }) =>
            new AppNotReached({ message: `${id} did not answer: ${message}` }),
        ),
        Effect.provideContext(services),
      );
    return {
      list: (app) => asked(app, askTools),
      call: (app, tool, args) =>
        asked(app, (address) => askTool(address, tool, args)),
      page: (app, tool) => asked(app, (address) => askPage(address, tool)),
    };
  }),
).pipe(Layer.provide(FetchHttpClient.layer));
