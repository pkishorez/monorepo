import { Effect, Option } from 'effect';
import { isNeverCached, type WorkerBuildInfo } from '../../build/index.ts';
import {
  fetchNetwork,
  type GlobalScope,
  type KeepAlive,
  matchKept,
  precachedUrls,
  servePrecached,
} from '../precache/index.ts';
import { handleNavigation, isHandledNavigation } from './navigation.ts';
import { handleRuntimeCache } from './strategies/index.ts';

type Handler = Effect.Effect<Response, Error, GlobalScope | KeepAlive>;

const isStaticData = (url: URL, origin: string): boolean =>
  url.origin === origin &&
  url.pathname.includes('/_data/') &&
  url.pathname.endsWith('.json');

const keptFirst = (
  request: Request,
  otherwise: Option.Option<Handler>,
): Option.Option<Handler> =>
  Option.some(
    Effect.flatMap(
      matchKept(request),
      Option.match({
        onSome: Effect.succeed,
        onNone: () =>
          Option.getOrElse(otherwise, (): Handler => fetchNetwork(request)),
      }),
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
    const runtime = handleRuntimeCache(info.config, request, origin);
    return isStaticData(url, origin) ? keptFirst(request, runtime) : runtime;
  };
};
