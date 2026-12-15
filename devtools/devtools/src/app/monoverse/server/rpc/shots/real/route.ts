import { Effect, Layer, Schema } from 'effect';
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http';

import { Shots } from '../../../services/shots/contract/index.js';
import { Snapshots } from '../../../services/snapshots/contract/index.js';
import { SHOT_PATH, ShotSizeSchema } from '../contract/index.js';
import { shotsFolder } from './folder.js';

const nothing = HttpServerResponse.empty({ status: 404 });

const isSize = Schema.is(ShotSizeSchema);

const services = Layer.mergeAll(
  Layer.effect(Shots)(Effect.service(Shots)),
  Layer.effect(Snapshots)(Effect.service(Snapshots)),
);

export const shotRoute = HttpRouter.add(
  'GET',
  SHOT_PATH,
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const asked = new URL(request.url, 'http://devtools').searchParams;
    const root = asked.get('root');
    const path = asked.get('path');
    const story = asked.get('story');
    const size = asked.get('size');
    if (root === null || path === null || story === null || !isSize(size))
      return nothing;
    const folder = yield* shotsFolder({
      root,
      branch: asked.get('branch'),
      path,
    });
    if (folder === null) return nothing;
    const shots = yield* Shots;
    const file = yield* shots.picture(folder, size, story);
    if (file === null) return nothing;
    return yield* HttpServerResponse.file(file, {
      headers: {
        'content-type': 'image/png',
        'cache-control': 'private, max-age=31536000, immutable',
      },
    });
  }).pipe(Effect.orElseSucceed(() => nothing)),
).pipe(HttpRouter.provideRequest(services));
