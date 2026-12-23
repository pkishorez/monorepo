import { Effect, FileSystem, Layer, Path } from 'effect';
import {
  HttpMiddleware,
  HttpRouter,
  HttpServerRequest,
  HttpServerRespondable,
  HttpServerResponse,
  HttpStaticServer,
} from 'effect/http';
import type { HttpPlatform } from 'effect/http';
import { FILES_PATH } from '../app-contract/index.ts';
import { AppData } from './define.ts';

const OPEN_TO_ANY_ORIGIN = {
  'access-control-allow-origin': '*',
  'access-control-expose-headers':
    'Accept-Ranges, Content-Length, Content-Range, ETag',
};

const PREFLIGHT = {
  ...OPEN_TO_ANY_ORIGIN,
  'access-control-allow-methods': 'GET, HEAD',
  'access-control-allow-headers': 'If-None-Match, If-Range, Range',
  'access-control-max-age': '86400',
};

const refused = (status: number) => HttpServerResponse.empty({ status });

const isPlainName = (name: string) =>
  name !== '' && name !== '.' && name !== '..' && !/[/\\\0]/.test(name);

const pathAsked = (pathname: string): string | null => {
  if (!pathname.startsWith(`${FILES_PATH}/`)) return null;
  try {
    const names = pathname
      .slice(FILES_PATH.length + 1)
      .split('/')
      .map(decodeURIComponent);
    return names.every(isPlainName) ? names.join('/') : null;
  } catch {
    return null;
  }
};

const urlPath = (path: Path.Path, relative: string) =>
  `/${relative.split(path.sep).map(encodeURIComponent).join('/')}`;

export const filesRoute = <R>(
  files: (path: string) => Effect.Effect<string | null, never, R>,
  key: string,
): Layer.Layer<
  never,
  never,
  | HttpRouter.HttpRouter
  | R
  | AppData
  | FileSystem.FileSystem
  | Path.Path
  | HttpPlatform.HttpPlatform
> =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      const router = yield* HttpRouter.HttpRouter;
      const services = yield* Effect.context<R>();
      const disk = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const { folder } = yield* AppData;
      const root = yield* Effect.orDie(disk.realPath(folder));
      const serve = yield* Effect.orDie(
        HttpStaticServer.make({
          root,
          index: undefined,
          cacheControl: 'private, no-cache',
        }),
      );

      const insideRoot = (found: string) =>
        Effect.map(disk.realPath(path.resolve(root, found)), (real) => {
          const inside = path.relative(root, real);
          const leaves =
            inside.split(path.sep)[0] === '..' || path.isAbsolute(inside);
          return leaves || inside === '' ? null : inside;
        }).pipe(Effect.orElseSucceed(() => null));

      const answer = Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest;
        if (request.method === 'OPTIONS')
          return HttpServerResponse.empty({ headers: PREFLIGHT });
        if (request.method !== 'GET' && request.method !== 'HEAD')
          return refused(405);
        const [pathname = '', query = ''] = request.url.split('?');
        if (new URLSearchParams(query).get('key') !== key) return refused(401);
        const asked = pathAsked(pathname);
        const found =
          asked === null
            ? null
            : yield* Effect.provideContext(files(asked), services);
        const file = found === null ? null : yield* insideRoot(found);
        if (file === null) return refused(404);
        return yield* serve.pipe(
          Effect.provideService(
            HttpServerRequest.HttpServerRequest,
            request.modify({ url: urlPath(path, file) }),
          ),
        );
      });

      yield* router.add(
        '*',
        `${FILES_PATH}/*`,
        answer.pipe(
          Effect.catch(HttpServerRespondable.toResponse),
          Effect.map(HttpServerResponse.setHeaders(OPEN_TO_ANY_ORIGIN)),
          HttpMiddleware.withLoggerDisabled,
        ),
      );
    }),
  );
