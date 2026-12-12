import { Effect, Option } from 'effect';
import {
  attempt,
  fetchNetwork,
  type GlobalScope,
} from '../global-scope/index.js';

export const downloadEntry = (
  cache: Cache,
  url: string,
): Effect.Effect<void, Error, GlobalScope> =>
  Effect.gen(function* () {
    if ((yield* attempt(() => cache.match(url))) !== undefined) return;
    const response = yield* fetchNetwork(url, { cache: 'reload' });
    if (!response.ok) {
      return yield* Effect.fail(
        new Error(`Precache download failed: ${url} (${response.status})`),
      );
    }
    yield* attempt(() => cache.put(url, withoutRedirect(response)));
  });

const withoutRedirect = (response: Response): Response =>
  response.redirected
    ? new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      })
    : response;

export const downloadPage = (
  cache: Cache,
  url: string,
  build: string | undefined,
): Effect.Effect<void, Error, GlobalScope> =>
  Effect.gen(function* () {
    const held = yield* attempt(() => cache.match(url));
    if (held !== undefined && (yield* isDrawnBy(held, build))) return;
    const first = yield* drawnBy(url, { cache: 'reload' }, build);
    const page = Option.isSome(first)
      ? first
      : yield* drawnBy(
          url,
          { cache: 'no-store', headers: { 'cache-control': 'no-cache' } },
          build,
        );
    if (Option.isNone(page)) {
      yield* attempt(() => cache.delete(url));
      return yield* Effect.fail(
        new Error(`Precache download failed: ${url} is another build's page`),
      );
    }
    yield* attempt(() => cache.put(url, page.value));
  });

const drawnBy = (
  url: string,
  init: RequestInit,
  build: string | undefined,
): Effect.Effect<Option.Option<Response>, Error, GlobalScope> =>
  Effect.gen(function* () {
    const response = yield* fetchNetwork(url, init);
    if (!response.ok) {
      return yield* Effect.fail(
        new Error(`Precache download failed: ${url} (${response.status})`),
      );
    }
    const body = yield* attempt(() => response.text());
    if (build !== undefined && !body.includes(build)) return Option.none();
    return Option.some(
      new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      }),
    );
  });

const isDrawnBy = (
  page: Response,
  build: string | undefined,
): Effect.Effect<boolean, Error> =>
  build === undefined
    ? Effect.succeed(true)
    : Effect.map(
        attempt(() => page.text()),
        (body) => body.includes(build),
      );
