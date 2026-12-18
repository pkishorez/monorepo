import { Effect } from 'effect';
import {
  HttpRouter,
  HttpServerRequest,
  HttpServerRespondable,
  HttpServerResponse,
  HttpStaticServer,
} from 'effect/http';

import { Kabuki } from '../kabuki/index.js';

export const FAKES_PATH = '/fakes';

const split = (url: string) => {
  const [, id = '', rest = ''] = /^\/fakes\/([^/?]*)(.*)$/.exec(url) ?? [];
  return { id, rest };
};

export const fakesLive = HttpRouter.use((router) =>
  Effect.gen(function* () {
    const { fakeApps } = yield* Kabuki;
    yield* router.add(
      'GET',
      `${FAKES_PATH}/*`,
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest;
        const { id, rest } = split(request.url);
        const running = fakeApps.child('apps', id);
        if (running === undefined)
          return HttpServerResponse.text(
            `No Fake App runs at ${FAKES_PATH}/${id}/. Start it from DevTools.`,
            { status: 404 },
          );
        const files = yield* HttpStaticServer.make({
          root: running.model.files,
          spa: true,
          cacheControl: 'no-cache',
        });
        return yield* files.pipe(
          Effect.provideService(
            HttpServerRequest.HttpServerRequest,
            request.modify({ url: rest }),
          ),
          Effect.catchTag('HttpServerError', HttpServerRespondable.toResponse),
        );
      }),
    );
  }),
);
