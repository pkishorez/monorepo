import type { Layer } from 'effect';
import { Effect } from 'effect';
import { Releases } from '../../services/releases/contract/index.ts';

const SHARED = {
  'access-control-allow-origin': '*',
};

const FOR_EVER = 'public, max-age=31536000, immutable';

const PREFIX = '/releases/';

export const downloads = (services: Layer.Layer<Releases>) => ({
  prefix: PREFIX,
  answer: (request: Request): Promise<Response> => {
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return Promise.resolve(
        new Response('Only GET', {
          status: 405,
          headers: { ...SHARED, allow: 'GET, HEAD' },
        }),
      );
    return Effect.runPromise(
      Effect.map(
        Effect.flatMap(Releases, ({ file }) =>
          file(new URL(request.url).pathname.slice(PREFIX.length)),
        ),
        (file) =>
          file === null
            ? new Response('Not found', { status: 404, headers: SHARED })
            : new Response(request.method === 'HEAD' ? null : file.body, {
                headers: {
                  ...SHARED,
                  'content-type': file.contentType,
                  'cache-control': file.changes ? 'no-cache' : FOR_EVER,
                  ...(file.uploaded && {
                    'last-modified': file.uploaded.toUTCString(),
                  }),
                },
              }),
      ).pipe(Effect.provide(services)),
    );
  },
});
