import { Suspense } from 'react';
import type { ComponentType } from 'react';
import { hydrateRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { Context, Effect, Layer, Scope } from 'effect';
import { History } from '../../core/history/index.ts';
import type { SavedHistory } from '../../core/history/index.ts';
import { Snapshot } from '../../core/snapshot/index.ts';
import { QueryCache } from '../../query/index.ts';
import type { Served } from '../../routing/router/index.ts';
import { Start } from '../app/index.ts';
import { View } from '../../react/view/index.ts';
import type { AppRuntime } from '../../react/view/index.ts';
import { browser } from '../../routing/router/adapter/browser/index.ts';
import {
  NOT_HERE,
  PageContext,
  RuntimeContext,
  appOf,
  readPage,
} from '../app/protocol/index.ts';
import type {
  QueryCacheOptions,
  ServedApp,
  Serving,
  StartApp,
} from '../app/protocol/index.ts';
import { keptAnswer, loading } from './rpc.ts';

/*
 * Start in the browser, from the page a server drew:
 *
 * 1. Read     the Page the server wrote as JSON: its Metadata, its files and
 *             the History the app was drawn from.
 * 2. Preload  the lazy Views the server drew, which it marked in the head, so
 *             hydrating never waits on their code.
 * 3. Seed     the Query cache, made once for the page, with each page's
 *             `data.loader` the server drew it with, arrived when the
 *             server's Loader answered: every read that restarts finds its
 *             answer, fresh for the page's Stale time, so hydrating fetches
 *             nothing.
 * 4. Hydrate  the Document around the App drawn from that History, with the
 *             URL in the browser's history, the Loaders served by the
 *             Loader RPC, the Query cache, and the app's own Layer. Once it
 *             is mounted its Runtime is made, running, and the pages drawn
 *             loading, the client ones, load their data.
 * 5. Redraw   with new code, after a hot reload: the new App carries on from
 *             the History the old one leaves, replayed with the new code,
 *             with the same Query cache.
 *
 * In the App Shell the server drew no app: the Document is hydrated, and
 * the app is drawn in the boundary the server left, at the browser's URL,
 * in place of what the app says shows until then. Its static pages start
 * from the answers the build kept, read first, so a static page opens whole,
 * as the build drew it; every other page starts loading.
 */

/** The page once hydrated: its React root, and how to draw it again with new code. */
export interface Hydrated {
  readonly root: Root;
  /** Draw the page again with new code, as after a hot reload: the app carries on from its History. */
  readonly redraw: (app: StartApp) => void;
}

type DrawnApp = ComponentType<{ readonly saved?: SavedHistory }>;
/** The App's own hook for the running app, which the Document reads through `Start.useRuntime()`. */
type Runs = { readonly useRuntime: () => AppRuntime };
/** `View.app`, for an app whose Actor Start only knows as any: its Layer was checked by `Start.app`. */
type Untyped = (view: unknown, options: object) => unknown;

/** How long the App Shell waits for the build's Static Data before it draws the app with its static pages loading. */
const WAIT = 150;

/**
 * What the static pages at the browser's URL start from, in the App Shell:
 * each one's answer as the build kept it, if it comes within `WAIT`. A
 * service worker that keeps the Static Data answers at once; a page whose
 * answer is late, or is not data, starts loading and loads it itself.
 */
const keptAt = async (
  app: ServedApp,
  { routes }: Serving,
  data: string | undefined,
): Promise<Readonly<Record<string, Served>> | undefined> => {
  const at = app.startAt();
  if (data === undefined || !at) return undefined;
  const wanted = routes
    .places(at.route)
    .filter((place) => place.render === 'static' && place.input)
    .map(({ name, params }) => ({ name, params }));
  if (wanted.length === 0) return undefined;
  const read = keptAnswer(routes, data);
  const answers = Promise.all(
    wanted.map((place) => Effect.runPromise(read(place))),
  );
  const late = new Promise<undefined>((done) => setTimeout(done, WAIT));
  const served: Record<string, Served> = {};
  for (const [name, answer] of (await Promise.race([answers, late])) ?? []) {
    if (answer?._tag !== 'Loaded') continue;
    served[name] = { outcome: answer, at: Date.now() };
  }
  return served;
};

/** The Query cache, for as long as the page lives: its store, if any, read first. */
const queryCacheOf = async (options: QueryCacheOptions | undefined) => {
  const scope = Scope.makeUnsafe();
  const context = await Effect.runPromise(
    Layer.buildWithScope(QueryCache.layer(options), scope),
  );
  return Context.get(context, QueryCache);
};

/** Hydrates the page a server drew. */
export const client = async (exported: StartApp): Promise<Hydrated> => {
  // 1. Read
  const drawn = readPage(document);
  // 2. Preload
  await View.preload(
    Array.from(document.querySelectorAll('link[data-kabuki-view]'), (link) =>
      link.getAttribute('data-kabuki-view')!,
    ),
  );
  const { data } = drawn.page;
  const first = appOf(exported);
  // 3. Seed
  const cache = await queryCacheOf(first.queryCache);
  /** The History the app is drawn from: the server's, or in the App Shell, one at the browser's URL with what the build kept. */
  const saved = await (async (): Promise<SavedHistory | undefined> => {
    if (drawn.page.saved) return drawn.page.saved;
    const { app, serving } = first;
    const served = await keptAt(app, serving, data);
    const at = app.startAt();
    if (!served || !at) return undefined;
    return History.save(
      app.actor,
      History.init(serving.fill(Snapshot.init(app.actor, at), served)),
    );
  })();
  if (saved) {
    const { app, serving } = first;
    const snapshot = History.snapshot(
      app.actor,
      History.load(app.actor, saved),
    );
    await Effect.runPromise(
      serving
        .seed(snapshot)
        .pipe(Effect.provideService(QueryCache, cache)) as Effect.Effect<void>,
    );
  }
  const page = (next: StartApp) => {
    const {
      app,
      serving,
      document: Document = Start.Document,
      loading: shown = null,
      layer,
      name,
      attach,
    } = appOf(next);
    const App = (View.app as Untyped)(app, {
      layer: Layer.mergeAll(
        browser(),
        loading(serving.routes, data === undefined ? {} : { data }),
        Layer.succeed(QueryCache, cache),
        layer ?? (Layer.empty as unknown as Layer.Layer<any>),
      ) as never,
      // On the browser's Adapter, so it starts at the browser's URL.
      input: () => app.startAt(),
      ...(name && { name }),
      ...(attach && { attach }),
    }) as unknown as DrawnApp;
    const drawnApp = saved ? <App saved={saved} /> : <App />;
    return (
      <PageContext value={drawn}>
        <RuntimeContext value={(App as unknown as Runs).useRuntime}>
          <Document>
            {drawn.page.saved ? (
              drawnApp
            ) : (
              <Suspense fallback={shown}>{drawnApp}</Suspense>
            )}
          </Document>
        </RuntimeContext>
      </PageContext>
    );
  };
  // 4. Hydrate
  const root = hydrateRoot(document, page(exported), {
    // The App Shell's boundary, which the server left for the browser on purpose.
    onRecoverableError: (error) => {
      if ((error as { digest?: string } | null)?.digest === NOT_HERE) return;
      reportError(error);
    },
  });
  // 5. Redraw
  return { root, redraw: (next) => root.render(page(next)) };
};
