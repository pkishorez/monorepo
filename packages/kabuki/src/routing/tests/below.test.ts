import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import { Runtime } from '../../core/index.ts';
import type { Instance } from '../../core/snapshot/index.ts';
import { QueryCache } from '../../query/index.ts';
import { View } from '../../react/index.ts';
import { Page, Router } from '../index.ts';
import { Loading } from '../page/index.ts';

/*
 * A root page that keeps the page below: the pages of the history entry
 * under the one shown are made beside the pages shown, handed that entry's
 * Route, so a View can draw the page below under the current one.
 */

const Post = Page.define({
  path: '/:slug',
  params: { slug: Schema.String },
  loader: Schema.Struct({ title: Schema.String }),
});
const Blog = Page.define({
  path: '/blog',
  loader: Schema.Array(Schema.String),
  pages: { Post },
});
const Home = Page.define({ path: '/' });
const Stats = Page.define({
  path: '/stats',
  loader: Schema.Struct({ visits: Schema.Number }),
});

const make = (below: boolean) => {
  const App = Page.define({ pages: { Home, Blog, Stats }, below });
  const AppLive = App.build({
    pages: {
      Home: Home.build(),
      Stats: Stats.build(),
      Blog: Blog.build({ pages: { Post: Post.build() } }),
    },
  });
  const Routes = Router.define(App);
  const loaders = Routes.loaders({
    Blog: () => counted('Blog').pipe(Effect.as(['hello'])),
    Stats: () => counted('Stats').pipe(Effect.as({ visits: 3 })),
    'Blog.Post': {
      paths: () => Effect.succeed([{ slug: 'hello' }]),
      load: ({ slug }) =>
        counted(`Post:${slug}`).pipe(Effect.as({ title: slug })),
    },
  });
  const Root = Router.view(
    Routes,
    View.make(AppLive, ({ children }) => {
      const under: Partial<typeof children> = Page.below(children);
      expectTypeOf(under.Home).toEqualTypeOf(children.Home);
      return null;
    }),
  );
  return { Routes, Root, memory: Loading.memory(Routes, loaders) };
};

let calls: Record<string, number> = {};
const counted = (name: string) =>
  Effect.sync(() => {
    calls[name] = (calls[name] ?? 0) + 1;
  });

const wait = (ms: number) =>
  Effect.promise(() => new Promise((done) => setTimeout(done, ms)));
const until = (check: () => void) =>
  Effect.promise(() => vi.waitFor(check, { timeout: 1000, interval: 5 }));

const run = <A>(effect: Effect.Effect<A, never, Scope.Scope | QueryCache>) => {
  calls = {};
  return Effect.runPromise(
    Effect.scoped(effect).pipe(Effect.provide(QueryCache.layer())),
  );
};

const start = (app: ReturnType<typeof make>) =>
  Effect.gen(function* () {
    const cache = yield* QueryCache;
    return (yield* Runtime.scoped(
      app.Root.actor as never,
      {
        layer: Layer.merge(app.memory, Layer.succeed(QueryCache, cache)),
      } as never,
    )) as Runtime;
  });

/** The root page: the Router's one Child. */
const rootOf = (app: Runtime) =>
  app.snapshot.root.children['page'] as unknown as Instance;
const childrenOf = (app: Runtime) =>
  rootOf(app).children as Readonly<Record<string, Instance | undefined>>;
const routeOf = (app: Runtime) =>
  (rootOf(app).props as { readonly route: Record<string, unknown> }).route;
const pending = (app: Runtime) =>
  (app.snapshot.root.model as { readonly pending: unknown }).pending;
const send = (app: Runtime, message: object) => app.root.send(message as never);

describe('a root page that keeps the page below', () => {
  it('makes the page of the entry below beside the page shown', () =>
    run(
      Effect.gen(function* () {
        const app = make(true);
        const runtime = yield* start(app);
        expect(routeOf(runtime)['below']).toBeUndefined();
        expect(Page.below(childrenOf(runtime))).toEqual({});
        send(runtime, { _tag: 'Pushed', route: app.Routes.Blog() });
        yield* until(() => expect(pending(runtime)).toBeNull());
        expect(routeOf(runtime)['below']).toEqual(app.Routes.Home());
        const below = Page.below(childrenOf(runtime));
        expect(Object.keys(below)).toEqual(['Home']);
        expect(below['Home']?.actor).toBe('Home');
        expect(childrenOf(runtime)['Blog']?.actor).toBe('Blog');
      }),
    ));

  it('hands a page below the Route it names, its own pages too', () =>
    run(
      Effect.gen(function* () {
        const app = make(true);
        const runtime = yield* start(app);
        send(runtime, { _tag: 'Pushed', route: app.Routes.Blog() });
        yield* until(() => expect(pending(runtime)).toBeNull());
        send(runtime, {
          _tag: 'Pushed',
          route: app.Routes.Blog.Post({ slug: 'hello' }),
        });
        yield* until(() =>
          expect(routeOf(runtime)['below']).toEqual(app.Routes.Blog()),
        );
        const shown = childrenOf(runtime)['Blog']!;
        const below = Page.below(childrenOf(runtime))['Blog']!;
        expect(below.address).not.toBe(shown.address);
        expect(
          (below.props as { route: { page?: unknown } }).route.page,
        ).toBeUndefined();
        expect(Object.values(below.children).filter(Boolean)).toEqual([]);
        expect(
          (shown.children as Record<string, Instance | undefined>)['Post']
            ?.actor,
        ).toBe('Post');
      }),
    ));

  it('goes Back at once: the page it goes to is drawn below, data and all', () =>
    run(
      Effect.gen(function* () {
        const app = make(true);
        const runtime = yield* start(app);
        send(runtime, { _tag: 'Pushed', route: app.Routes.Stats() });
        yield* until(() => expect(pending(runtime)).toBeNull());
        send(runtime, { _tag: 'Pushed', route: app.Routes.Home() });
        yield* until(() =>
          expect(routeOf(runtime)['below']).toEqual(app.Routes.Stats()),
        );
        yield* wait(20);
        send(runtime, { _tag: 'Went', by: -1 });
        expect(pending(runtime)).toBeNull();
        expect(routeOf(runtime)['page']).toEqual(app.Routes.Stats());
        expect(routeOf(runtime)['below']).toEqual(app.Routes.Home());
      }),
    ));

  it('has nothing below at the first entry, nor after a replace there', () =>
    run(
      Effect.gen(function* () {
        const app = make(true);
        const runtime = yield* start(app);
        send(runtime, { _tag: 'Replaced', route: app.Routes.Blog() });
        yield* until(() => expect(pending(runtime)).toBeNull());
        expect(routeOf(runtime)['below']).toBeUndefined();
        expect(Page.below(childrenOf(runtime))).toEqual({});
      }),
    ));
});

describe('a root page that does not keep it', () => {
  it('makes no page below and hands no Route below, as before', () =>
    run(
      Effect.gen(function* () {
        const app = make(false);
        const runtime = yield* start(app);
        send(runtime, { _tag: 'Pushed', route: app.Routes.Blog() });
        yield* until(() => expect(pending(runtime)).toBeNull());
        expect(routeOf(runtime)['below']).toBeUndefined();
        expect(Object.keys(childrenOf(runtime))).toEqual(['Blog']);
        expect(Page.below(childrenOf(runtime))).toEqual({});
      }),
    ));
});
