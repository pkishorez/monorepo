import { Effect, Layer, Schema } from 'effect';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import { expect, it } from 'vitest';

import { client, PortFile, server } from './index.ts';

const Api = RpcGroup.make(
  Rpc.make('Open', {
    success: Schema.Struct({ name: Schema.String, file: PortFile }),
  }),
);

const Handlers = Api.toLayer({
  Open: () =>
    Effect.succeed({
      name: 'film',
      file: new Blob(['a film'], { type: 'video/mp4' }),
    }),
});

it('carries a file across a port as itself, beside other values', async () => {
  const { port1, port2 } = new MessageChannel();
  const opened = await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        yield* Layer.build(server(Api, port2).pipe(Layer.provide(Handlers)));
        const context = yield* Layer.build(client(Api, port1));
        const api = yield* RpcClient.make(Api).pipe(
          Effect.provideContext(context),
        );
        return yield* api.Open();
      }),
    ),
  );
  port1.close();
  expect(opened.name).toBe('film');
  expect(opened.file).toBeInstanceOf(Blob);
  expect(opened.file.type).toBe('video/mp4');
  expect(await opened.file.text()).toBe('a film');
});
