import { client } from '@kestack/rpc-toolkit/rpc/http';
import { Effect, Layer, Schema } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { Authz } from '../../../authz/index.js';
import { bearer } from '../../../guard/index.js';
import { signedElsewhere, signing } from '../signing.js';

const Api = RpcGroup.make(
  Rpc.make('WhoAmI', { success: Schema.String }).pipe(Authz.required),
);

const messagesSent = (
  signs: typeof signedElsewhere,
): Promise<ReadonlyArray<string>> => {
  const sent: Array<string> = [];
  const send: typeof fetch = async (address, init) => {
    sent.push(await new Request(address, init).text());
    return new Response(null, { status: 503 });
  };
  return Effect.gen(function* () {
    const api = yield* RpcClient.make(Api);
    yield* Effect.exit(
      Effect.provideService(api.WhoAmI(), FetchHttpClient.Fetch, send),
    );
    return sent;
  }).pipe(
    Effect.scoped,
    Effect.provide(
      Layer.merge(client(Api, { url: 'https://api.test/rpc' }), signs),
    ),
    Effect.runPromise,
  );
};

describe('signedElsewhere', () => {
  it('sends a guarded call as it is, for another program to sign', async () => {
    const [message] = await messagesSent(signedElsewhere);
    expect(message).toContain('WhoAmI');
    expect(message).not.toContain('authorization');
  });

  it('leaves out what signing adds', async () => {
    const [message] = await messagesSent(
      signing({
        signature: Effect.succeed(bearer('a-token')),
        refused: 'Unauthenticated',
        recheck: Effect.void,
      }),
    );
    expect(message).toContain('Bearer a-token');
  });
});
