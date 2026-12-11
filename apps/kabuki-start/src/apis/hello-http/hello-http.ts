import { Context, Effect, Layer } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { HttpApiClient } from 'effect/http-api';
import { HelloApi } from './calls.ts';

const url = import.meta.env.VITE_HELLO_HTTP_URL;

const make = Effect.map(
  HttpApiClient.make(HelloApi, { baseUrl: url }),
  (client) => ({
    public: client.greetings.public(),
    authenticated: client.greetings.authenticated(),
    authorized: client.greetings.authorized(),
  }),
);

export class HelloHttp extends Context.Service<
  HelloHttp,
  Effect.Success<typeof make>
>()('kabuki-start/HelloHttp') {
  static readonly url = url;
  static readonly layer = Layer.effect(HelloHttp, make).pipe(
    Layer.provide(FetchHttpClient.layer),
  );
}
