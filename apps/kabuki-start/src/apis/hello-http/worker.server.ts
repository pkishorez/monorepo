import { Effect, FileSystem, Layer, Path } from 'effect';
import { Etag, HttpPlatform, HttpRouter } from 'effect/http';
import { HttpApiBuilder } from 'effect/http-api';
import { Authz } from '@kestack/auth-toolkit';
import { auth } from '@kestack/auth-toolkit/server';
import { HelloApi } from './calls.ts';

interface Env {
  readonly AUTH_URL: string;
  readonly SITE_ORIGIN: string;
}

const Greetings = HttpApiBuilder.group(HelloApi, 'greetings', (handlers) =>
  handlers
    .handle('public', () =>
      Effect.succeed('Hello, whoever you are, from the HTTP Worker'),
    )
    .handle('authenticated', () =>
      Effect.map(
        Authz.User,
        ({ user }) => `Hello ${user.name}, signed in, from the HTTP Worker`,
      ),
    )
    .handle('authorized', () =>
      Effect.map(
        Authz.User,
        ({ user }) => `Hello ${user.name}, the owner, from the HTTP Worker`,
      ),
    ),
);

const Platform = Layer.mergeAll(
  Etag.layer,
  Path.layer,
  HttpPlatform.layer.pipe(Layer.provide(FileSystem.layerNoop({}))),
  FileSystem.layerNoop({}),
);

export const serve = (guard: ReturnType<typeof auth.http>, site: string) =>
  HttpRouter.toWebHandler(
    Layer.mergeAll(
      HttpApiBuilder.layer(HelloApi),
      HttpRouter.cors({ allowedOrigins: [site], credentials: true }),
    ).pipe(
      Layer.provide(Greetings),
      Layer.provide(guard),
      Layer.provide(Platform),
    ),
    { disableLogger: true },
  ).handler;

let served: ((request: Request) => Promise<Response>) | undefined;

export default {
  fetch: (request: Request, env: Env) =>
    (served ??= serve(auth.http({ url: env.AUTH_URL }), env.SITE_ORIGIN))(
      request,
    ),
};
