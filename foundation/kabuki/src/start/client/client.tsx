import { Suspense } from 'react';
import type { ComponentType } from 'react';
import { hydrateRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { Context, Effect, Layer, Scope } from 'effect';
import { History, Snapshot } from '../../core/index.ts';
import type { SavedHistory } from '../../core/index.ts';
import { QueryCache } from '../../query/index.ts';
import type { Served } from '../../routing/index.ts';
import { View } from '../../react/index.ts';
import type { AppRuntime } from '../../react/index.ts';
import {
  Start,
  NOT_HERE,
  PageContext,
  RuntimeContext,
  appOf,
  readPage,
} from '../app/index.ts';
import { browser } from '../../routing/index.ts';
import type {
  QueryCacheOptions,
  ServedApp,
  Serving,
  StartApp,
} from '../app/index.ts';
import { keptAnswer, loading } from './rpc.ts';

export interface Hydrated {
  readonly root: Root;
  /** Draw the page again with new code, as after a hot reload: the app carries on from its History. */
  readonly redraw: (app: StartApp) => void;
}

type DrawnApp = ComponentType<{ readonly saved?: SavedHistory }>;
type Runs = { readonly useRuntime: () => AppRuntime };
type Untyped = (view: unknown, options: object) => unknown;

const WAIT = 150;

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

const queryCacheOf = async (options: QueryCacheOptions | undefined) => {
  const scope = Scope.makeUnsafe();
  const context = await Effect.runPromise(
    Layer.buildWithScope(QueryCache.layer(options), scope),
  );
  return Context.get(context, QueryCache);
};

/** Hydrates the page a server drew. */
export const client = async (exported: StartApp): Promise<Hydrated> => {
  const drawn = readPage(document);
  await View.preload(
    Array.from(document.querySelectorAll('link[data-kabuki-view]'), (link) =>
      link.getAttribute('data-kabuki-view')!,
    ),
  );
  const { data } = drawn.page;
  const first = appOf(exported);
  const cache = await queryCacheOf(first.queryCache);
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
  const root = hydrateRoot(document, page(exported), {
    onRecoverableError: (error) => {
      if ((error as { digest?: string } | null)?.digest === NOT_HERE) return;
      reportError(error);
    },
  });
  return { root, redraw: (next) => root.render(page(next)) };
};
