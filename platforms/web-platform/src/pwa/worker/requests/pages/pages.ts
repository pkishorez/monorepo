import { Effect, Option } from 'effect';
import type { WorkerBuildInfo } from '../../../contract/config/index.js';
import type { GlobalScope } from '../../global-scope/index.js';
import { fetchNetwork } from '../../global-scope/index.js';
import { matchPrecache, SHELL_URL } from '../../precache/index.js';

const isStartAddress = (pathname: string): boolean =>
  pathname.startsWith('/_kabuki/');
const isFileName = (pathname: string): boolean => /\.[^/]+$/.test(pathname);
const isPage = (pathname: string): boolean =>
  !isStartAddress(pathname) && !isFileName(pathname);

export const isHandledNavigation = (
  info: WorkerBuildInfo,
  request: Request,
  origin: string,
): boolean => {
  const url = new URL(request.url);
  return (
    request.mode === 'navigate' &&
    url.origin === origin &&
    isPage(url.pathname) &&
    !info.config.navigation.denylist.some((prefix) =>
      url.pathname.startsWith(prefix),
    )
  );
};

export const handleNavigation = (
  info: WorkerBuildInfo,
  request: Request,
): Effect.Effect<Response, Error, GlobalScope> =>
  Effect.flatMap(
    matchPrecache(info.buildId, SHELL_URL),
    Option.match({
      onNone: () => fetchNetwork(request),
      onSome: Effect.succeed,
    }),
  );
