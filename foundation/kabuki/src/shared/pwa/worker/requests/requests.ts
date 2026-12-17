import { Effect, Option } from 'effect';
import { isNeverCached, type WorkerBuildInfo } from '../../build/index.ts';
import {
  fetchNetwork,
  type GlobalScope,
  type KeepAlive,
  matchKept,
  precachedUrls,
  refreshKept,
  servePrecached,
} from '../precache/index.ts';
import { handleNavigation, isHandledNavigation } from './navigation.ts';
import { handleRuntimeCache } from './strategies/index.ts';

type Handler = Effect.Effect<Response, Error, GlobalScope | KeepAlive>;

export const isStaticData = (url: URL, origin: string): boolean =>
  url.origin === origin &&
  url.pathname.includes('/_data/') &&
  url.pathname.endsWith('.json');

const keptWhenOffline = (request: Request, handler: Handler): Handler =>
  Effect.catch(handler, (error) =>
    Effect.flatMap(
      matchKept(request),
      Option.match({
        onSome: Effect.succeed,
        onNone: () => Effect.fail(error),
      }),
    ),
  );

const staticData = (
  info: WorkerBuildInfo,
  request: Request,
  origin: string,
): Handler =>
  keptWhenOffline(
    request,
    Option.getOrElse(
      handleRuntimeCache(info.config, request, origin, refreshKept),
      (): Handler =>
        Effect.tap(fetchNetwork(request), (response) =>
          refreshKept(request, response.clone()),
        ),
    ),
  );

export const makeFetchRouter = (info: WorkerBuildInfo, origin: string) => {
  const precached = precachedUrls(info, origin);
  return (request: Request): Option.Option<Handler> => {
    const url = new URL(request.url);
    if (request.method !== 'GET' || !url.protocol.startsWith('http')) {
      return Option.none();
    }
    if (isNeverCached(info.config.neverCache, request, origin)) {
      return Option.none();
    }
    if (request.mode === 'navigate') {
      return isHandledNavigation(info, request, origin)
        ? Option.some(handleNavigation(info, request))
        : Option.none();
    }
    url.hash = '';
    if (precached.has(url.href)) {
      return Option.some(servePrecached(info.buildId, request));
    }
    return isStaticData(url, origin)
      ? Option.some(staticData(info, request, origin))
      : handleRuntimeCache(info.config, request, origin);
  };
};
