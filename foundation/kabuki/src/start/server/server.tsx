import { Context, Effect, Exit, Layer, Scope, Stream } from 'effect';
import { Loading } from '../../routing/index.ts';
import { Start, PAGES, PATH, SHELL, appOf, pagesOf } from '../app/index.ts';
import type {
  Outcome,
  Place,
  RenderMode,
  Served,
} from '../../routing/index.ts';
import { DATA } from '../contract/index.ts';
import type { StartApp, Wanted } from '../app/index.ts';
import type { Build } from '../contract/index.ts';
import type { Handler, Host } from '../platform/index.ts';
import { kept } from './cache.ts';
import { keptOf } from './kept.ts';
import { drawer } from './draw.tsx';
import type { At } from './draw.tsx';
import { serverOf } from './layers.ts';
import type { StartServer } from './layers.ts';
import { answer } from './rpc.ts';
import { lifetimes } from './lifetimes.ts';
import {
  PRIVATE,
  SHARED,
  broken,
  found,
  headOf,
  html,
  notAllowed,
  permanent,
} from './respond.ts';

export interface HandlerOptions {
  /** What `src/app` default-exports: `Start.app(…)`. */
  readonly app: StartApp;
  /** What `src/loaders.server` default-exports: `Start.server({ loaders, … })`; none if no place has an Input. */
  readonly server?: StartServer;
  /** What the Vite plugin knows of the build. */
  readonly build: Build;
}

type Load = (
  wanted: ReadonlyArray<Wanted>,
) => Effect.Effect<Readonly<Record<string, Outcome>>>;

const drawnHere = (places: ReadonlyArray<Place>) => {
  const client = places.findIndex((place) => place.render === 'client');
  return client < 0 ? places : places.slice(0, client);
};

const isFile = (pathname: string) => /\.[^/]+$/.test(pathname);

const pathOf = (url: string, base: URL) => new URL(url, base).pathname;

export const handler = (options: HandlerOptions): Handler => {
  const { build } = options;
  const {
    app,
    serving,
    document = Start.Document,
    loading: shown,
  } = appOf(options.app);
  const { loaders, layers } = serverOf(options.server);
  const draw = drawer(app, serving, document, build, shown);
  const layerFor = lifetimes(layers);
  const modes = new Map<string, RenderMode>(
    serving.routes.every.map((place) => [place.name, place.render]),
  );
  const readKept =
    build.data === undefined ? undefined : keptOf(serving.routes, build.data);
  const keptFor = (host: Host) =>
    readKept && host.files ? readKept(host.files) : undefined;
  const split = (host: Host, wanted: ReadonlyArray<Wanted>) => {
    const read = keptFor(host);
    const isKept = ({ name }: Wanted) =>
      read !== undefined && modes.get(name) === 'static';
    return {
      read,
      here: wanted.filter(isKept),
      run: wanted.filter((place) => !isKept(place)),
    };
  };

  const loadingFor = (
    request: Request,
    env: unknown,
    headers: Headers,
    wanted: ReadonlyArray<Wanted>,
  ) =>
    Loading.memory(serving.routes, loaders as never, {
      request: () => request,
    }).pipe(
      Layer.provide(
        layerFor({
          env,
          request,
          headers,
          visitor: wanted.some(({ name }) => modes.get(name) !== 'static'),
        }),
      ),
    ) as Layer.Layer<Loading>;

  const load =
    (request: Request, host: Host, headers: Headers): Load =>
    (wanted) => {
      const { read, here, run } = split(host, wanted);
      const loaded: Effect.Effect<Readonly<Record<string, Outcome>>> =
        run.length === 0
          ? Effect.succeed({})
          : Effect.gen(function* () {
              const loading = yield* Loading;
              return yield* loading.load(run);
            }).pipe(
              Effect.provide(loadingFor(request, host.env, headers, run)),
            );
      if (!read || here.length === 0) return loaded;
      return Effect.all(
        [Effect.forEach(here, read, { concurrency: 'unbounded' }), loaded],
        { concurrency: 'unbounded' },
      ).pipe(
        Effect.map(([answers, rest]) => ({
          ...Object.fromEntries(answers),
          ...rest,
        })),
      );
    };

  const each =
    (request: Request, host: Host, headers: Headers) =>
    async (
      wanted: ReadonlyArray<Wanted>,
    ): Promise<Stream.Stream<readonly [string, Outcome]>> => {
      const { read, here, run } = split(host, wanted);
      const answers: Stream.Stream<readonly [string, Outcome]> = read
        ? Stream.fromIterable(here).pipe(
            Stream.mapEffect(read, {
              concurrency: 'unbounded',
              unordered: true,
            }),
          )
        : Stream.empty;
      if (run.length === 0) return answers;
      const scope = await Effect.runPromise(Scope.make());
      const close = Scope.close(scope, Exit.void);
      const context = await Effect.runPromise(
        Layer.buildWithScope(
          loadingFor(request, host.env, headers, run),
          scope,
        ).pipe(Effect.onError(() => close)),
      );
      const loading = Context.get(context, Loading);
      const loaded = (
        loading.each
          ? loading.each(run)
          : Stream.unwrap(
              Effect.map(loading.load(run), (answers) =>
                Stream.fromIterable(Object.entries(answers)),
              ),
            )
      ).pipe(Stream.ensuring(close));
      return here.length === 0 ? loaded : Stream.merge(answers, loaded);
    };

  const loaded = async (
    run: Load,
    places: ReadonlyArray<Place>,
  ): Promise<
    | Extract<Outcome, { readonly _tag: 'Redirect' }>
    | {
        readonly _tag: 'Loaded';
        readonly served: Readonly<Record<string, Served>>;
        readonly status: number;
      }
  > => {
    const wanted = places.filter((place) => place.input);
    const outcomes = await Effect.runPromise(
      run(wanted.map(({ name, params }) => ({ name, params }))),
    );
    const served: Record<string, Served> = {};
    let status = 200;
    for (const { name } of wanted) {
      const outcome: Outcome = outcomes[name] ?? {
        _tag: 'Broken',
        reason: `no answer for ${name}`,
      };
      if (outcome._tag === 'Redirect') return outcome;
      if (outcome._tag === 'NotFound') status = Math.max(status, 404);
      if (outcome._tag === 'Broken') {
        console.error(
          `[@kestack/kabuki/start] the Loader of ${name} broke:`,
          outcome.reason,
        );
        status = 500;
      }
      served[name] = { outcome, at: Date.now() };
    }
    return { _tag: 'Loaded', served, status };
  };

  const drawn = async (at: At, status: number, cache: string) =>
    html(await draw.page(at), status, cache);

  const pages = JSON.stringify(
    pagesOf(
      serving.routes.every,
      serving.routes.paths(),
      build.id,
      serving.routes.render,
    ),
  );
  const shell = async (request: Request, host: Host) => {
    const file =
      build.id !== undefined && host.files
        ? await host.files(`${build.base}${SHELL.slice(1)}`)
        : undefined;
    if (file) return html(await file.text(), 200, SHARED);
    const drawShell = async () =>
      html(await draw.shell(), 200, build.id === undefined ? PRIVATE : SHARED);
    return build.id === undefined
      ? drawShell()
      : kept(
          host.cache,
          SHARED,
          build.id,
          new URL(SHELL, request.url),
          drawShell,
        );
  };

  const page = async (
    request: Request,
    host: Host,
    headers: Headers,
  ): Promise<Response> => {
    const url = new URL(request.url);
    const at = app.startAt(`${url.pathname}${url.search}`);
    if (!at) return new Response(null, { status: 404 });
    const route = at.route as { readonly _tag: string };
    const written = app.href(route);
    if (route._tag !== 'NotFound' && pathOf(written, url) !== url.pathname)
      return permanent(
        written.includes('?') ? written : `${written}${url.search}`,
      );

    if (
      serving.routes.render === 'client' &&
      !(route._tag === 'NotFound' && isFile(url.pathname))
    )
      return shell(request, host);
    const places = serving.routes.places(route);
    const unlisted =
      build.id !== undefined &&
      host.files !== undefined &&
      places.length > 0 &&
      places.every((place) => place.render === 'static');
    if (unlisted) {
      const file = await host.files!(url.pathname);
      if (file) return html(await file.text(), 200, SHARED);
    }
    const here = drawnHere(places);
    const shared =
      build.id !== undefined &&
      !unlisted &&
      here.every((place) => place.render === 'static');
    const cache = shared ? SHARED : PRIVATE;
    const drawPage = async () => {
      const answer = await loaded(load(request, host, headers), here);
      if (answer._tag === 'Redirect') {
        const to = answer.href ?? app.href(answer.route);
        return answer.permanent ? permanent(to) : found(to);
      }
      if (unlisted && answer.status === 200)
        return drawn(
          { route: serving.routes.NotFound({ path: url.pathname }) },
          404,
          PRIVATE,
        );
      const status =
        route._tag === 'NotFound' || unlisted ? 404 : answer.status;
      return drawn(
        { route, served: answer.served },
        status,
        status === 200 ? cache : PRIVATE,
      );
    };
    return shared
      ? kept(host.cache, SHARED, build.id!, url, drawPage)
      : drawPage();
  };

  const sent = (response: Response, headers: Headers) => {
    for (const [name, value] of headers) response.headers.append(name, value);
    return response;
  };

  return {
    fetch: async (request, host) => {
      try {
        const headers = new Headers();
        const { pathname } = new URL(request.url);
        if (pathname === PATH)
          return request.method === 'POST'
            ? sent(
                await answer(
                  serving.routes,
                  request,
                  each(request, host, headers),
                ),
                headers,
              )
            : new Response(null, { status: 405, headers: { allow: 'POST' } });
        if (pathname.startsWith(`${build.base}${DATA}/`))
          return new Response(null, {
            status:
              build.data !== undefined &&
              host.files &&
              pathname.startsWith(`${build.data}/`)
                ? 404
                : 410,
            headers: { 'cache-control': PRIVATE },
          });
        if (pathname === PAGES || pathname === SHELL) {
          if (request.method !== 'GET' && request.method !== 'HEAD')
            return notAllowed();
          const response =
            pathname === PAGES
              ? new Response(pages, {
                  headers: {
                    'content-type': 'application/json',
                    'cache-control': PRIVATE,
                  },
                })
              : await shell(request, host);
          return request.method === 'HEAD' ? headOf(response) : response;
        }
        if (request.method === 'HEAD')
          return headOf(
            sent(
              await page(
                new Request(request, { method: 'GET' }),
                host,
                headers,
              ),
              headers,
            ),
          );
        if (request.method !== 'GET') return notAllowed();
        return sent(await page(request, host, headers), headers);
      } catch (error) {
        console.error('[@kestack/kabuki/start] a request failed:', error);
        return broken();
      }
    },
  };
};
