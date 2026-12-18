import { Effect } from 'effect';
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http';

import { Kabuki, pictureAt } from '../kabuki/index.js';

export const SHOTS_PATH = '/shots';

const PICTURE = /^\/shots\/([^/?]+)\/([^/?]+)\/([^?]+)\.png(?:\?|$)/;

const nothing = HttpServerResponse.text('There is no such picture.', {
  status: 404,
});

export const shotsLive = HttpRouter.use((router) =>
  Effect.gen(function* () {
    const { fakeApp } = yield* Kabuki;
    yield* router.add(
      'GET',
      `${SHOTS_PATH}/*`,
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest;
        const [, id = '', size = '', story = ''] =
          PICTURE.exec(request.url) ?? [];
        const app = fakeApp(id);
        const file = app && pictureAt(app.model, size, story);
        if (!file) return nothing;
        return yield* HttpServerResponse.file(file, {
          headers: { 'cache-control': 'private, max-age=31536000, immutable' },
        }).pipe(Effect.catch(() => Effect.succeed(nothing)));
      }),
    );
  }),
);
