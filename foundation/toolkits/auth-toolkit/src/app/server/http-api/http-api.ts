import { Context, FileSystem, Layer, Path } from 'effect';
import {
  Etag,
  HttpPlatform,
  HttpRouter,
  HttpServerResponse,
} from 'effect/http';
import {
  HttpApiBuilder,
  type HttpApi,
  type HttpApiGroup,
} from 'effect/http-api';

import type { HttpId, PublicHttpId } from '../../guard/index.js';
import type { EveryEndpointLabelled, Guard } from '../contract/index.js';
import { challengeOf, fronted, type Answer } from '../front/index.js';
import {
  checkHttpLabels,
  httpGuardLayer,
  type Challenge,
} from '../guard-layer/index.js';

type Platform =
  | Etag.Generator
  | FileSystem.FileSystem
  | HttpPlatform.HttpPlatform
  | HttpRouter.HttpRouter
  | Path.Path;

type Given = HttpId | PublicHttpId | Platform;

type NothingMissing<R> = [Exclude<R, Given>] extends [never]
  ? unknown
  : { readonly 'still needs': Exclude<R, Given> };

const platform = Layer.mergeAll(
  Etag.layer,
  Path.layer,
  HttpPlatform.layer.pipe(Layer.provideMerge(FileSystem.layerNoop({}))),
);

/**
 * Answers `api` to the callers `guard` lists.
 *
 * `handlers` is every group's `HttpApiBuilder.group`, with its Services, its
 * policies and any other middleware already given. Every endpoint needs a
 * label. It also answers the browser's CORS questions and, with
 * `thirdParties`, the page someone else's app starts from.
 */
export const serve = <
  Id extends string,
  Groups extends HttpApiGroup.Constraint,
  R,
>(
  guard: Guard,
  api: HttpApi.HttpApi<Id, Groups> & EveryEndpointLabelled<Groups>,
  handlers: Layer.Layer<HttpApiGroup.ToService<Id, Groups>, unknown, R> &
    NothingMissing<R>,
): Answer => {
  checkHttpLabels(guard, api as unknown as HttpApi.Top);
  const challenge: Challenge = (response, permission) =>
    response.status === 401 || response.status === 403
      ? HttpServerResponse.setHeader(
          response,
          'www-authenticate',
          challengeOf(guard, {
            status: response.status,
            permissions: [permission],
          }),
        )
      : response;
  const { handler } = HttpRouter.toWebHandler(
    HttpApiBuilder.layer(api as HttpApi.HttpApi<Id, Groups>).pipe(
      Layer.provide(handlers as Layer.Layer<any, unknown, any>),
      Layer.provide(httpGuardLayer(guard, challenge)),
      Layer.provide(platform),
    ) as Layer.Layer<never, unknown, HttpRouter.HttpRouter>,
    { disableLogger: true },
  );
  return fronted(guard, (request) =>
    handler(request, Context.empty() as never),
  );
};
