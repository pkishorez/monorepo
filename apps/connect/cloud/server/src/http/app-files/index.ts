import type { Layer } from 'effect';
import { Effect } from 'effect';
import { Catalog } from '../../services/catalog/index.ts';

export const PREFIX = '/apps/';

const SHARED = {
  'access-control-allow-origin': '*',
};

const FOR_EVER = 'public, max-age=31536000, immutable';

const notFound = () =>
  new Response('Not found', { status: 404, headers: SHARED });

export const appFilesHandler = (services: Layer.Layer<Catalog>) => ({
  prefix: PREFIX,
  answer: (request: Request): Promise<Response> => {
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return Promise.resolve(
        new Response('Only GET', {
          status: 405,
          headers: { ...SHARED, allow: 'GET, HEAD' },
        }),
      );
    const parts = new URL(request.url).pathname.slice(PREFIX.length).split('/');
    if (parts.length !== 3) return Promise.resolve(notFound());
    const [id, version, name] = parts as [string, string, string];
    return Effect.runPromise(
      Effect.map(
        Effect.flatMap(Catalog, (catalog) => catalog.file(id, version, name)),
        (file) =>
          file === null
            ? notFound()
            : new Response(request.method === 'HEAD' ? null : file.body, {
                headers: {
                  ...SHARED,
                  'content-type': file.contentType,
                  'cache-control': FOR_EVER,
                },
              }),
      ).pipe(Effect.provide(services)),
    );
  },
});
