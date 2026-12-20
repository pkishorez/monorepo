import { Context, Effect, FileSystem, Layer, Path } from 'effect';
import { Etag, HttpPlatform, HttpRouter } from 'effect/http';
import { HttpApiBuilder } from 'effect/http-api';
import { Authz } from '@kestack/auth-toolkit';
import { auth } from '@kestack/auth-toolkit/server';
import { MeApi } from './contract.ts';

const handlers = HttpApiBuilder.group(MeApi, 'me', (handlers) =>
  handlers.handle('whoami', () =>
    Effect.map(Authz.User, ({ user }) => ({
      name: user.name,
      email: user.email,
    })),
  ),
);

const made = new Map<string, (request: Request) => Promise<Response>>();

export const me = (authUrl: string) => {
  const known = made.get(authUrl);
  if (known !== undefined) return known;
  const { handler } = HttpRouter.toWebHandler(
    HttpApiBuilder.layer(MeApi).pipe(
      Layer.provide(handlers),
      Layer.provide(auth.http({ url: authUrl })),
      Layer.provide(
        Layer.mergeAll(
          Etag.layer,
          Path.layer,
          HttpPlatform.layer.pipe(Layer.provideMerge(FileSystem.layerNoop({}))),
        ),
      ),
    ),
    { disableLogger: true },
  );
  const answer = (request: Request) => handler(request, Context.empty());
  made.set(authUrl, answer);
  return answer;
};
