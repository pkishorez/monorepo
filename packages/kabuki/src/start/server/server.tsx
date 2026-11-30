import { Context, Effect, Exit, Layer, Scope, Stream } from 'effect';
import { Loading } from '../../routing/page/index.ts';
import { Start } from '../app/index.ts';
import type { Outcome, Place, RenderMode } from '../../routing/route/index.ts';
import type { Served } from '../../routing/router/index.ts';
import {
  DATA,
  PAGES,
  PATH,
  SHELL,
  appOf,
  pagesOf,
} from '../app/protocol/index.ts';
import type { Build, StartApp, Wanted } from '../app/protocol/index.ts';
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

/*
 * Start on the server: the `Handler` a platform's adapter hands every
 * request, which draws the page a URL names and serves the Loaders to the
 * browser. It never runs a Runtime, and knows no platform: the adapter
 * hands it the env and the Cache, if there is one.
 *
 * 1. Route    `POST /_kabuki/load` is the Loader RPC; `GET /_kabuki/pages`
 *             the Pages and `GET /_kabuki/shell` the App Shell: the file
 *             the build wrote, or drawn and kept as a static page is where
 *             there is none; see `app/protocol/pages.ts`. A page is a `GET`.
 * 2. Read     the URL; a redirect in the Routes, or a URL not written as its
 *             Route is, is a `308` to the Route's URL.
 * 3. Split    the Route's places into those drawn here, static and dynamic,
 *             and those under the first client place, which the browser loads.
 *             Under a client root the browser draws everything: every URL is
 *             the App Shell, with a `200`, one that names no page too, as the
 *             app reads it; only a file that is not there stays a `404`.
 * 4. Load     the Loaders of the places drawn here, all at once, with the
 *             request unless the place is static, and their two Layers:
 *             the visitor only if a place is not static; see `lifetimes.ts`.
 *             A static place's Loader ran at the build: where the build
 *             kept the Static Data and the platform hands its files, its answer
 *             is read from there, and a path the build did not list is not
 *             found; see `kept.ts`. In dev, or with no files, it runs.
 *             A URL that is all static and gets here though the platform
 *             hands the build's files is one the build did not list: a
 *             `404`, drawn as the app's not-found page if no place with
 *             data says it is not found. Under the Static Data, a path
 *             with no file is a `404` in this build's, and a `410` in any
 *             other or with no files, so the browser asks the Loader RPC.
 *             A Redirect is a `302`, or a `308` if it says it is permanent,
 *             to its Route or the URL outside the app it names. Each other
 *             page's `data.loader` is set from what its Loader came to: its
 *             data, arrived when it did, or failed, so its page draws that;
 *             a place not found makes the page a `404`, one that broke a
 *             `500`.
 * 5. Draw     the Router's init at the Route, each page's `data.loader` set,
 *             as a History that starts from it, in the Document; see
 *             `draw.tsx`. A client page's is not, and it draws its loading
 *             screen. Nothing else reads on the server.
 * 6. Keep     a whole page whose places drawn here are all static, in the
 *             Cache under the build id; any other page, nowhere. Headers a
 *             Loader added go out with it.
 *
 * A URL whose places drawn here are all static seldom gets here: the build
 * drew it, `prerender.ts`, and the platform answers it with that file.
 */

export interface HandlerOptions {
  /** What `src/app` default-exports: `Start.app(…)`. */
  readonly app: StartApp;
  /** What `src/loaders.server` default-exports: `Start.server({ loaders, … })`; none if no place has an Input. */
  readonly server?: StartServer;
  /** What the Vite plugin knows of the build. */
  readonly build: Build;
}

/** Runs the Loaders of the places asked for, at once, each answered on its own. */
type Load = (
  wanted: ReadonlyArray<Wanted>,
) => Effect.Effect<Readonly<Record<string, Outcome>>>;

/** The places drawn on the server: every place above the first client one. */
const drawnHere = (places: ReadonlyArray<Place>) => {
  const client = places.findIndex((place) => place.render === 'client');
  return client < 0 ? places : places.slice(0, client);
};

/** Whether a path that names no page asks for a file, not a page: it has an extension. */
const isFile = (pathname: string) => /\.[^/]+$/.test(pathname);

/** The path of a URL, without its query. */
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
  /** Reads a static place's answer as the build kept it, where there is a build and the platform hands its files. */
  const keptFor = (host: Host) =>
    readKept && host.files ? readKept(host.files) : undefined;
  /** The places asked for, split into those read from the build's Static Data and those whose Loaders run. */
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

  // 4. Load
  /** What the Loaders of `wanted` run with: the memory Loading, handed this request, and their Layers. */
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

  /** Runs the Loaders of `wanted` at once, as the memory Loading does, handed this request; a static place's kept answer is read. */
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

  /**
   * The Loaders of `wanted`, each answered as it is done, for the Loader
   * RPC. What they run with is made first, so the headers it adds are there
   * before the answer starts; it is let go once the last place is answered.
   */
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

  /** What each place with data drawn here came to; a Redirect, the outermost first, instead. */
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

  // 5. Draw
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
  /** The App Shell, the same for everyone until the next deploy: the file the build wrote, else drawn and kept. */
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
    // 2. Read
    const url = new URL(request.url);
    const at = app.startAt(`${url.pathname}${url.search}`);
    if (!at) return new Response(null, { status: 404 });
    const route = at.route as { readonly _tag: string };
    const written = app.href(route);
    if (route._tag !== 'NotFound' && pathOf(written, url) !== url.pathname)
      return permanent(
        written.includes('?') ? written : `${written}${url.search}`,
      );

    // 3. Split
    if (
      serving.routes.render === 'client' &&
      !(route._tag === 'NotFound' && isFile(url.pathname))
    )
      return shell(request, host);
    const places = serving.routes.places(route);
    // A URL that is all static is a file the build drew: one that gets here, the build did not list.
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
      // Unlisted, and no place with data says it is not found: the app's own not-found page.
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
    // 6. Keep
    return shared
      ? kept(host.cache, SHARED, build.id!, url, drawPage)
      : drawPage();
  };

  /** The response, with the headers the Loaders added. */
  const sent = (response: Response, headers: Headers) => {
    for (const [name, value] of headers) response.headers.append(name, value);
    return response;
  };

  return {
    fetch: async (request, host) => {
      try {
        const headers = new Headers();
        // 1. Route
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
        // The Static Data, where the platform found no file: this build's is a
        // path it did not list; another build's, or with no files, is gone,
        // so the browser asks the Loader RPC.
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
