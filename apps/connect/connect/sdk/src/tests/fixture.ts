import { createServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import {
  NodeHttpPlatform,
  NodeHttpServer,
  NodeServices,
} from '@effect/platform-node';
import { Context, Effect, Layer, Schedule, Schema } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import { client } from '@kestack/rpc-toolkit/rpc/websocket';
import { StdTable } from '@kestack/std-toolkit/table';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { APP_PATH, defineAppContract, single } from '../app-contract/index.ts';
import { AppData, appHandlersLayer } from '../server/index.ts';

export const Greetings = defineAppContract({
  Greeting: single({ output: Schema.Struct({ said: Schema.String }) }),
});

export const greetHandlers = appHandlersLayer(Greetings, {
  Greeting: () =>
    Effect.map(AppData, ({ folder }) => ({ said: `Hello from ${folder}` })),
});

export const Note = EntityESchema.make('Note', 'noteId', {
  book: Schema.String,
  text: Schema.String,
}).build();

const definition = StdTable.define('notes')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

export const notesTable = StdTable.make(definition, {
  notes: definition
    .entity(Note)
    .primary({ pk: ['book'] })
    .index('LSI1', 'byUpdate', { sk: ['_u'] })
    .build(),
});

export const freePort = Effect.callback<number>((resume) => {
  const probe = createNetServer();
  probe.listen(0, '127.0.0.1', () => {
    const address = probe.address();
    const port =
      typeof address === 'object' && address !== null ? address.port : 0;
    probe.close(() => resume(Effect.succeed(port)));
  });
});

export const disk = Layer.merge(NodeServices.layer, NodeHttpPlatform.layer);

export const listenOn = (port: number) =>
  NodeHttpServer.layer(createServer, { host: '127.0.0.1', port });

export const serving = <E>(
  routes: Layer.Layer<never, E, HttpRouter.HttpRouter>,
  port = 0,
) =>
  Effect.map(
    Layer.build(
      HttpRouter.serve(routes, {
        disableLogger: true,
        disableListenLog: true,
      }).pipe(Layer.provideMerge(listenOn(port))),
    ),
    (built) =>
      HttpServer.formatAddress(
        Context.get(built, HttpServer.HttpServer).address,
      ),
  );

export const greet = (url: string, key: string) =>
  Effect.flatMap(RpcClient.make(Greetings.calls), (greetings) =>
    greetings.Greeting({}),
  ).pipe(
    Effect.map(({ said }) => said),
    Effect.provide(
      client(Greetings.calls, {
        url: `${url}${APP_PATH}`,
        key,
        retryTransientErrors: false,
      }),
    ),
    Effect.scoped,
  );

export const greetOnceUp = (url: string, key: string) =>
  greet(url, key).pipe(
    Effect.retry({ schedule: Schedule.spaced('20 millis'), times: 100 }),
  );
