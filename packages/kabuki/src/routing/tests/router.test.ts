import { Effect, Fiber, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { Command, History, Runtime, Snapshot } from '../../core/index.ts';
import type { Instance } from '../../core/snapshot/index.ts';
import { Mutation, QueryCache } from '../../query/index.ts';
import { View } from '../../react/index.ts';
import { Navigation, Page, Router } from '../index.ts';
import { Loading } from '../capabilities/index.ts';
import type { Types } from '../../core/actor/index.ts';
import { Adapter } from '../router/adapter/index.ts';
import type { NotFoundError, RedirectTo } from '../page/index.ts';

/*
 * The Router running in memory, over a Query cache: a move holds up to its
 * delay while the cache loads the pages it brings, each page reads its
 * Loader's answer as `data.loader`, and the cache answers Back, a preload,
 * a reload and a Mutation.
 */

const Summary = Schema.Struct({ slug: Schema.String, title: Schema.String });
const PostData = Schema.Struct({
  slug: Schema.String,
  title: Schema.String,
  body: Schema.String,
});

const Post = Page.define({
  path: '/:slug',
  params: { slug: Schema.String },
  loader: PostData,
  tags: ({ slug }) => [`post:${slug}`],
  model: Schema.Struct({ draft: Schema.NullOr(Schema.String) }),
  message: Schema.TaggedUnion({ Edit: {}, Typed: { text: Schema.String } }),
  metadata: (_, post) => ({ title: post?.title ?? 'A post' }),
});
const PostLive = Post.build({
  init: () => ({ model: { draft: null } }),
  on: {
    // A page that copies its data into its Model reads `data.loader`.
    Edit: (_, { data }) =>
      data.loader.value._tag === 'Success'
        ? { model: { draft: data.loader.value.value.body } }
        : {},
    Typed: ({ text }) => ({ model: { draft: text } }),
  },
});
const Blog = Page.define({
  path: '/blog',
  query: { tag: Schema.optionalKey(Schema.String) },
  loader: Schema.Array(Summary),
  pages: { Post },
});
const BlogLive = Blog.build({ pages: { Post: PostLive } });
const Home = Page.define({ path: '/', metadata: { title: 'Home' } });
const Stats = Page.define({
  path: '/stats',
  render: 'client',
  query: { since: Schema.optionalKey(Schema.String) },
  loader: Schema.Struct({ visits: Schema.Number }),
});
const App = Page.define({ pages: { Home, Blog, Stats } });
const AppLive = App.build({
  pages: { Home: Home.build(), Blog: BlogLive, Stats: Stats.build() },
});
const Routes = Router.define(App, {
  redirect: { '/posts/:slug': (r, { slug }) => r.Blog.Post({ slug }) },
});

const POSTS = [
  { slug: 'hello', title: 'Hello', body: 'Hi.' },
  { slug: 'again', title: 'Again', body: 'Hi again.' },
];

/** How many times each Loader ran, gates that hold an answer back, how the next one ends, and titles changed since. */
let calls: Record<string, number> = {};
let gates: Record<string, Promise<void>> = {};
let breaks = new Set<string>();
let titles: Record<string, string> = {};
const counted = (name: string) =>
  Effect.suspend(() => {
    calls[name] = (calls[name] ?? 0) + 1;
    return Effect.promise(() => gates[name] ?? Promise.resolve()).pipe(
      Effect.andThen(
        breaks.has(name) ? Effect.die(new Error(`${name} broke`)) : Effect.void,
      ),
    );
  });
const hold = (name: string) => {
  let open!: () => void;
  gates[name] = new Promise((done) => (open = done));
  return () => {
    delete gates[name];
    open();
  };
};

const loaders = Routes.loaders({
  Blog: () =>
    counted('Blog').pipe(
      Effect.as(POSTS.map(({ slug, title }) => ({ slug, title }))),
    ),
  'Blog.Post': {
    paths: () => Effect.succeed(POSTS.map(({ slug }) => ({ slug }))),
    load: ({ slug }) =>
      counted(`Blog.Post:${slug}`).pipe(
        Effect.flatMap(
          (): Effect.Effect<
            typeof PostData.Type,
            NotFoundError | RedirectTo
          > => {
            if (slug === 'old')
              return Effect.fail(
                Page.redirect(Routes.Blog.Post({ slug: 'hello' })),
              );
            if (slug === 'away')
              return Effect.fail(Page.redirect('https://example.com/away'));
            const post = POSTS.find((each) => each.slug === slug);
            return post
              ? Effect.succeed({ ...post, title: titles[slug] ?? post.title })
              : Effect.fail(Page.notFound());
          },
        ),
      ),
  },
  Stats: ({ since }) =>
    counted(since ? `Stats:${since}` : 'Stats').pipe(
      Effect.as({ visits: since ? 1 : 3 }),
    ),
});

const AppView = View.make(AppLive, () => null);
const Root = Router.view(Routes, AppView);
const memory = Loading.memory(Routes, loaders);

const wait = (ms: number) =>
  Effect.promise(() => new Promise((done) => setTimeout(done, ms)));
const settle = wait(10);
const run = <A>(effect: Effect.Effect<A, never, Scope.Scope | QueryCache>) => {
  calls = {};
  gates = {};
  breaks = new Set();
  titles = {};
  return Effect.runPromise(
    Effect.scoped(effect).pipe(Effect.provide(QueryCache.layer())),
  );
};

/** The app at its root, or as `options` say, over the test's Query cache and the Loaders in memory. */
const start = (
  options: {
    readonly input?: unknown;
    readonly layer?: Layer.Layer<any>;
    readonly running?: boolean;
  } = {},
  root: { readonly actor: any } = Root,
) =>
  Effect.gen(function* () {
    const cache = yield* QueryCache;
    return (yield* Runtime.scoped(root.actor, {
      ...(options.input === undefined ? {} : { input: options.input }),
      ...(options.running === undefined ? {} : { running: options.running }),
      layer: Layer.mergeAll(
        options.layer ?? memory,
        Layer.succeed(QueryCache, cache),
      ),
    } as never)) as Runtime;
  });

const walk = (at: Instance): ReadonlyArray<Instance> => [
  at,
  ...Object.values(at.children).flatMap((child) =>
    ((Array.isArray(child) ? child : [child]) as Array<Instance>).flatMap(walk),
  ),
];
const find = (app: Runtime, name: string) =>
  walk(app.snapshot.root).find((each) => each.actor === name);
/** What the page `name` reads as `data.loader`. */
const loaderOf = (app: Runtime, name: string) => {
  const found = find(app, name);
  return found && (app.at(found.address)?.data as any)?.loader;
};
const router = (app: Runtime) =>
  app.snapshot.root.model as {
    readonly entries: ReadonlyArray<{ readonly route: unknown }>;
    readonly at: number;
    readonly pending: { readonly to: unknown } | null;
  };
const send = (
  app: Runtime,
  message: { readonly _tag: string; readonly [field: string]: unknown },
) => app.root.send(message);
const push = (app: Runtime, route: unknown) =>
  send(app, { _tag: 'Pushed', route });

/** `data.loader` ready with `value`, not loading again behind it unless said. */
const ready = (value: unknown, more: object = {}) =>
  expect.objectContaining({
    status: 'ready',
    value: expect.objectContaining({
      _tag: 'Success',
      value,
      fetching: false,
      ...more,
    }),
  });
/** `data.loader` before its first answer: the page draws its loading screen. */
const PENDING = { status: 'initial', value: { _tag: 'Pending' } };
/** `data.loader` failed with `reason`. */
const failed = (reason: string, notFound: boolean) =>
  expect.objectContaining({
    status: 'ready',
    value: expect.objectContaining({
      _tag: 'Failure',
      error: { reason, notFound },
      fetching: false,
    }),
  });
const BLOG = POSTS.map(({ slug, title }) => ({ slug, title }));

describe('a move to pages with a Loader', () => {
  it('waits on the page shown while the Query cache loads them, then lands with every page ready', () =>
    run(
      Effect.gen(function* () {
        const open = hold('Blog.Post:hello');
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'hello' }));
        yield* settle;
        expect(find(app, 'Home')).toBeDefined();
        expect(router(app).pending?.to).toEqual(
          Routes.Blog.Post({ slug: 'hello' }),
        );
        open();
        yield* settle;
        expect(router(app).pending).toBeNull();
        expect(loaderOf(app, 'Blog')).toEqual(ready(BLOG));
        expect(loaderOf(app, 'Post')).toEqual(ready(POSTS[0]));
        // Parent and child were asked for together.
        expect(calls).toEqual({ Blog: 1, 'Blog.Post:hello': 1 });
      }),
    ));

  it('holds up to its delay, then lands with each page initial, ready once its answer comes', () =>
    run(
      Effect.gen(function* () {
        const open = hold('Blog.Post:hello');
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'hello' }));
        yield* wait(200);
        expect(router(app).pending).toBeNull();
        // Parent and child each read their own: the Blog is ready while the post still loads.
        expect(loaderOf(app, 'Blog')).toEqual(ready(BLOG));
        expect(loaderOf(app, 'Post')).toEqual(PENDING);
        open();
        yield* wait(350);
        expect(loaderOf(app, 'Post')).toEqual(ready(POSTS[0]));
        // The page joined the load the Router started: nothing ran twice.
        expect(calls['Blog.Post:hello']).toBe(1);
      }),
    ));

  it('loads parent and child side by side: the quicker shows first, never waiting on the other', () =>
    run(
      Effect.gen(function* () {
        const open = hold('Blog');
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'hello' }));
        yield* wait(500);
        expect(loaderOf(app, 'Blog')).toEqual(PENDING);
        expect(loaderOf(app, 'Post')).toEqual(ready(POSTS[0]));
        open();
        yield* settle;
        expect(loaderOf(app, 'Blog')).toEqual(ready(BLOG));
        expect(calls).toEqual({ Blog: 1, 'Blog.Post:hello': 1 });
      }),
    ));

  it('keeps a page whose params did not change, with its own Model', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'hello' }));
        yield* settle;
        const blog = find(app, 'Blog')!.address;
        app
          .at(find(app, 'Post')!.address)!
          .send({ _tag: 'Typed', text: 'mine' });
        push(app, Routes.Blog.Post({ slug: 'again' }));
        yield* settle;
        expect(find(app, 'Blog')!.address).toBe(blog);
        // New params, a new page: its Model starts again.
        expect(find(app, 'Post')!.model).toEqual({ draft: null });
        expect(calls).toEqual({
          Blog: 1,
          'Blog.Post:hello': 1,
          'Blog.Post:again': 1,
        });
      }),
    ));

  it('reads a page again when the query its Loader reads changes: the answer shown, changing, meanwhile', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        push(app, Routes.Stats());
        yield* settle;
        const stats = find(app, 'Stats')!.address;
        const open = hold('Stats:mon');
        push(app, Routes.Stats({ since: 'mon' }));
        yield* settle;
        expect(find(app, 'Stats')!.address).toBe(stats);
        expect(loaderOf(app, 'Stats')).toEqual(
          expect.objectContaining({
            status: 'changing',
            value: expect.objectContaining({ value: { visits: 3 } }),
          }),
        );
        open();
        yield* wait(350);
        expect(loaderOf(app, 'Stats')).toEqual(ready({ visits: 1 }));
      }),
    ));

  it('never loads a static page again for its query: it is the same whatever the query', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        push(app, Routes.Blog());
        yield* settle;
        push(app, Routes.Blog({ tag: 'again' }));
        yield* settle;
        expect(find(app, 'Blog')!.props).toMatchObject({
          query: { tag: 'again' },
        });
        expect(loaderOf(app, 'Blog')).toEqual(ready(BLOG));
        expect(calls).toEqual({ Blog: 1 });
      }),
    ));
});

describe('a Loader that does not answer with data', () => {
  it('fails its own page alone, as a PageFailure; a link to it again retries', () =>
    run(
      Effect.gen(function* () {
        breaks.add('Blog.Post:hello');
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'hello' }));
        yield* settle;
        expect(loaderOf(app, 'Blog')).toEqual(ready(BLOG));
        expect(loaderOf(app, 'Post')).toEqual(
          failed('Blog.Post:hello broke', false),
        );
        breaks.clear();
        push(app, Routes.Blog.Post({ slug: 'hello' }));
        yield* settle;
        expect(loaderOf(app, 'Post')).toEqual(ready(POSTS[0]));
      }),
    ));

  it('says not found on its page', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'nope' }));
        yield* settle;
        expect(loaderOf(app, 'Post')).toEqual(failed('Not found', true));
      }),
    ));

  it('Redirects during a move: the move goes on to where it says, and the page never sees it', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'old' }));
        yield* settle;
        const { entries, at } = router(app);
        expect(entries.map(({ route }) => route)).toEqual([
          Routes.Home(),
          Routes.Blog.Post({ slug: 'hello' }),
        ]);
        expect(at).toBe(1);
        expect(loaderOf(app, 'Post')).toEqual(ready(POSTS[0]));
      }),
    ));

  it('Redirects after a slow move landed: the Router replaces the entry, and the page never sees it', () =>
    run(
      Effect.gen(function* () {
        const open = hold('Blog.Post:old');
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'old' }));
        yield* wait(200);
        expect(router(app).entries[1]!.route).toEqual(
          Routes.Blog.Post({ slug: 'old' }),
        );
        expect(loaderOf(app, 'Post')).toEqual(PENDING);
        open();
        yield* wait(50);
        expect(router(app).entries.map(({ route }) => route)).toEqual([
          Routes.Home(),
          Routes.Blog.Post({ slug: 'hello' }),
        ]);
        expect(loaderOf(app, 'Post')).toEqual(ready(POSTS[0]));
      }),
    ));
});

describe('a Redirect out of the app', () => {
  /** An Adapter at `/` that keeps every URL it is asked to leave for. */
  const away = () => {
    const left: Array<readonly [string, unknown]> = [];
    const layer = Layer.succeed(Adapter, {
      url: () => '/',
      key: () => null,
      listen: () => () => {},
      push: () => {},
      replace: () => {},
      go: () => {},
      leave: (url, options) => void left.push([url, options]),
    });
    return { left, layer };
  };

  it('leaves for its URL in place of the entry, and drops the move', () =>
    run(
      Effect.gen(function* () {
        const { left, layer } = away();
        const app = yield* start({ layer: Layer.merge(memory, layer) });
        yield* settle;
        push(app, Routes.Blog.Post({ slug: 'away' }));
        yield* settle;
        expect(left).toEqual([['https://example.com/away', { replace: true }]]);
        expect(router(app).pending).toBeNull();
        const { entries, at } = router(app);
        expect(entries[at]!.route).toEqual(Routes.Home());
      }),
    ));

  it('in memory, drops the move and leaves nothing', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'away' }));
        yield* settle;
        expect(router(app).pending).toBeNull();
        expect(router(app).entries).toHaveLength(1);
      }),
    ));
});

describe('the Query cache, under a move', () => {
  it('answers Back with a fresh answer at once: a static page loads nothing again', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'hello' }));
        yield* settle;
        push(app, Routes.Home());
        yield* settle;
        hold('Blog.Post:hello');
        hold('Blog');
        send(app, { _tag: 'Went', by: -1 });
        yield* settle;
        expect(router(app).pending).toBeNull();
        expect(loaderOf(app, 'Post')).toEqual(ready(POSTS[0]));
        expect(calls).toEqual({ Blog: 1, 'Blog.Post:hello': 1 });
      }),
    ));

  it('shows a stale answer at once, and loads it again behind it', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        push(app, Routes.Stats());
        yield* settle;
        push(app, Routes.Home());
        // Past the delay: an answer younger than it is the one a move waited for.
        yield* wait(200);
        const open = hold('Stats');
        send(app, { _tag: 'Went', by: -1 });
        yield* settle;
        expect(router(app).pending).toBeNull();
        expect(loaderOf(app, 'Stats')).toEqual(
          ready({ visits: 3 }, { fetching: true, stale: true }),
        );
        open();
        yield* settle;
        expect(loaderOf(app, 'Stats')).toEqual(ready({ visits: 3 }));
        expect(calls['Stats']).toBe(2);
      }),
    ));

  it('a Preload prefetches: the move then needs no Loader', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        send(app, {
          _tag: 'Preloading',
          route: Routes.Blog.Post({ slug: 'again' }),
        });
        yield* settle;
        expect(calls).toEqual({ Blog: 1, 'Blog.Post:again': 1 });
        // The page shown did not move.
        expect(find(app, 'Home')).toBeDefined();
        push(app, Routes.Blog.Post({ slug: 'again' }));
        yield* settle;
        expect(loaderOf(app, 'Post')).toEqual(ready(POSTS[1]));
        expect(calls).toEqual({ Blog: 1, 'Blog.Post:again': 1 });
      }),
    ));

  it('a move during a Preload joins it', () =>
    run(
      Effect.gen(function* () {
        const open = hold('Blog.Post:again');
        const app = yield* start();
        send(app, {
          _tag: 'Preloading',
          route: Routes.Blog.Post({ slug: 'again' }),
        });
        yield* settle;
        push(app, Routes.Blog.Post({ slug: 'again' }));
        yield* settle;
        open();
        yield* settle;
        expect(loaderOf(app, 'Post')).toEqual(ready(POSTS[1]));
        expect(calls['Blog.Post:again']).toBe(1);
      }),
    ));
});

describe('a held Back', () => {
  it('moves the history at once, so a second Back and a push start from where it goes', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'hello' }));
        yield* settle;
        push(app, Routes.Blog.Post({ slug: 'again' }));
        yield* settle;
        push(app, Routes.Home());
        yield* settle;
        // Nothing kept: every Back now waits on its Loaders.
        yield* QueryCache.clearEffect;
        hold('Blog');
        hold('Blog.Post:again');
        hold('Blog.Post:hello');
        send(app, { _tag: 'Went', by: -1 });
        send(app, { _tag: 'Went', by: -1 });
        expect(router(app).at).toBe(1);
        // The page shown stays drawn while the move is held.
        expect(find(app, 'Home')).toBeDefined();
        push(app, Routes.Stats());
        yield* settle;
        const { entries, at } = router(app);
        expect(
          entries.map(({ route }) => (route as { _tag: string })._tag),
        ).toEqual(['Home', 'Blog', 'Stats']);
        expect(at).toBe(2);
      }),
    ));
});

describe('a reload', () => {
  it('loads the Query of every page on screen again, its answer and its own Model kept meanwhile', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'hello' }));
        yield* settle;
        const post = find(app, 'Post')!.address;
        app.at(post)!.send({ _tag: 'Typed', text: 'mine' });
        const open = hold('Blog.Post:hello');
        titles['hello'] = 'Hello again';
        send(app, { _tag: 'Reloaded' });
        yield* settle;
        expect(loaderOf(app, 'Post')).toEqual(
          ready(POSTS[0], { fetching: true }),
        );
        open();
        yield* settle;
        expect(loaderOf(app, 'Post')).toEqual(
          ready({ ...POSTS[0], title: 'Hello again' }),
        );
        expect(find(app, 'Post')!.address).toBe(post);
        expect(find(app, 'Post')!.model).toEqual({ draft: 'mine' });
        expect(calls).toEqual({ Blog: 2, 'Blog.Post:hello': 2 });
      }),
    ));

  it('two in a row show what the last one loaded, never an older answer', () =>
    run(
      Effect.gen(function* () {
        let version = 0;
        const counting = Loading.memory(
          Routes,
          Routes.loaders({
            ...loaders,
            Stats: () =>
              Effect.sync(() => (version += 1)).pipe(
                Effect.flatMap((visits) =>
                  Effect.as(Effect.sleep(visits === 2 ? 60 : 10), {
                    visits,
                  }),
                ),
              ),
          }),
        );
        const app = yield* start({ layer: counting });
        push(app, Routes.Stats());
        yield* wait(60);
        expect(loaderOf(app, 'Stats')).toEqual(ready({ visits: 1 }));
        send(app, { _tag: 'Reloaded' });
        yield* wait(5);
        send(app, { _tag: 'Reloaded' });
        yield* wait(150);
        expect(loaderOf(app, 'Stats')).toEqual(ready({ visits: 3 }));
      }),
    ));
});

describe('a Mutation', () => {
  it("that invalidates a page's tags reloads its data.loader, its patch shown meanwhile", () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'hello' }));
        yield* settle;
        const Rename = Mutation.make('Rename', {
          run: ({ slug, title }: { slug: string; title: string }) =>
            Effect.sync(() => void (titles[slug] = title)).pipe(
              Effect.andThen(Effect.sleep(20)),
            ),
          optimistic: ({ slug, title }) => [
            Post.query.patch({ slug }, (post) => ({ ...post, title })),
          ],
          invalidates: ({ slug }) => [`post:${slug}`],
        });
        const open = hold('Blog.Post:hello');
        const saving = yield* Effect.forkChild(
          Rename({ slug: 'hello', title: 'Renamed' }),
        );
        yield* settle;
        expect(loaderOf(app, 'Post')).toEqual(
          ready({ ...POSTS[0], title: 'Renamed' }),
        );
        yield* wait(30);
        expect(loaderOf(app, 'Post')).toEqual(
          ready({ ...POSTS[0], title: 'Renamed' }, { fetching: true }),
        );
        open();
        yield* Fiber.join(saving);
        yield* settle;
        expect(loaderOf(app, 'Post')).toEqual(
          ready({ ...POSTS[0], title: 'Renamed' }),
        );
        expect(calls['Blog.Post:hello']).toBe(2);
        // Its tag names the page's Query alone: the Blog is not loaded again.
        expect(calls['Blog']).toBe(1);
      }),
    ));
});

describe('a client page', () => {
  it('starts initial when the app opens at it, and loads once it runs', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({
          input: Root.startAt('/stats'),
          running: false,
        });
        expect(loaderOf(app, 'Stats')).toEqual(PENDING);
        yield* Effect.promise(() => app.start());
        yield* wait(350);
        expect(loaderOf(app, 'Stats')).toEqual(ready({ visits: 3 }));
      }),
    ));
});

describe('a Fork, the app carried on from an earlier Step', () => {
  /** A browser's history in memory: its entries, and the one shown. */
  const browser = (url: string) => {
    const entries: Array<{ url: string; key: string | null }> = [
      { url, key: null },
    ];
    let at = 0;
    const heard = new Set<() => void>();
    const tell = () => heard.forEach((changed) => changed());
    const layer = Layer.succeed(Adapter, {
      url: () => entries[at]!.url,
      key: () => entries[at]!.key,
      listen: (changed) => {
        heard.add(changed);
        return () => heard.delete(changed);
      },
      push: (url, key) => {
        entries.splice(at + 1, Infinity, { url, key });
        at++;
        tell();
      },
      replace: (url, key) => {
        entries[at] = { url, key };
        tell();
      },
      go: (by) => {
        at = Math.min(Math.max(at + by, 0), entries.length - 1);
        tell();
      },
      leave: () => {},
    });
    return { layer, shown: () => entries[at]!, count: () => entries.length };
  };
  /** The app with a History kept beside it, as a tool keeps one: every entry it plays, from its start. */
  const recorded = (tab: ReturnType<typeof browser>) =>
    Effect.gen(function* () {
      // Made stopped and started once it is followed, so no entry is missed.
      const app: Runtime = yield* start({
        layer: Layer.merge(memory, tab.layer),
        running: false,
      });
      let history = History.init(app.snapshot);
      app.subscribe((entries) => {
        history = History.add(history, entries);
      });
      yield* Effect.promise(() => app.start());
      return {
        app,
        head: () => history.head,
        /** The app Forked to `entry`, as a tool does: the same Runtime, its work started again there, running no Command. */
        fork: (entry: number) =>
          Effect.promise(() => {
            history = History.move(history, entry);
            return app.follow(History.snapshot(Root.actor, history), {
              restart: true,
            });
          }).pipe(Effect.as(app)),
      };
    });
  const current = (app: Runtime) => {
    const model = app.snapshot.root.model as {
      readonly entries: ReadonlyArray<{ readonly key: string; route: unknown }>;
      readonly at: number;
    };
    return model.entries[model.at]!;
  };

  it("carries on at the Step's own page, and puts the URL there", () =>
    run(
      Effect.gen(function* () {
        const tab = browser('/');
        const { app, head, fork } = yield* recorded(tab);
        yield* settle;
        push(app, Routes.Blog());
        yield* settle;
        const onBlog = head()!;
        push(app, Routes.Blog.Post({ slug: 'hello' }));
        yield* settle;
        expect(tab.shown().url).toBe('/blog/hello');

        const forked = yield* fork(onBlog);
        yield* settle;
        expect(current(forked).route).toEqual(Routes.Blog());
        expect(tab.shown()).toEqual({
          url: '/blog',
          key: current(forked).key,
        });
      }),
    ));

  it('goes to the entry the URL kept for it, when the Step had one', () =>
    run(
      Effect.gen(function* () {
        const tab = browser('/');
        const { app, head, fork } = yield* recorded(tab);
        yield* settle;
        push(app, Routes.Blog());
        yield* settle;
        push(app, Routes.Blog.Post({ slug: 'hello' }));
        yield* settle;
        send(app, { _tag: 'Went', by: -1 });
        yield* settle;
        const backOnBlog = head()!;
        send(app, { _tag: 'Went', by: 1 });
        yield* settle;
        expect(tab.shown().url).toBe('/blog/hello');

        const forked = yield* fork(backOnBlog);
        yield* settle;
        expect(current(forked).route).toEqual(Routes.Blog());
        expect(tab.shown()).toEqual({
          url: '/blog',
          key: current(forked).key,
        });
        // Back on the entry it kept, not a copy written over the one after.
        expect(tab.count()).toBe(3);
      }),
    ));
});

describe('the not-found Route', () => {
  it('is handed to the root page as its path', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        push(app, Routes.read('/nowhere').route);
        yield* settle;
        const props = find(app, 'App')!.props as {
          readonly route: { readonly notFound: string | null };
        };
        expect(props.route.notFound).toBe('/nowhere');
      }),
    ));
});

it('types a page: its Props, and its data.loader', () => {
  type Held = Types<typeof PostLive>;
  expectTypeOf<keyof Held['props']>().toEqualTypeOf<
    'params' | 'query' | 'route'
  >();
  const probe = (loader: Held['data']['loader']) => {
    const result = loader.value;
    // @ts-expect-error the answer is there only once it is a Success
    void result.value.title;
    return result._tag === 'Success'
      ? result.value.title
      : result._tag === 'Failure'
        ? result.error.reason
        : 'loading';
  };
  expect(probe).toBeTypeOf('function');
});

describe('a drawing a server saves', () => {
  it("sets each page's data.loader, keyed as its own read keys it, and restores through JSON as it was", () => {
    const at = Date.now();
    const snapshot = Root.fill(
      Snapshot.init(Root.actor, Root.startAt('/blog/hello')),
      {
        Blog: { outcome: { _tag: 'Loaded', data: BLOG }, at },
        'Blog.Post': { outcome: { _tag: 'NotFound' }, at },
      },
    );
    const saved = History.save(Root.actor, History.init(snapshot));
    const loaded = History.load(Root.actor, JSON.parse(JSON.stringify(saved)));
    // At its start: it has no entry.
    expect(loaded.head).toBeNull();
    const tree = History.snapshot(Root.actor, loaded).root as Instance;
    expect(tree).toEqual(snapshot.root);
    const blog = walk(tree).find((each) => each.actor === 'Blog')!;
    expect(blog.data).toEqual({
      loader: {
        key: '{}',
        value: {
          _tag: 'Success',
          value: BLOG,
          fetching: false,
          placeholder: false,
          stale: false,
          at,
        },
      },
    });
    const post = walk(tree).find((each) => each.actor === 'Post')!;
    expect(post.data).toEqual({
      loader: {
        key: '{"slug":"hello"}',
        value: {
          _tag: 'Failure',
          error: { reason: 'Not found', notFound: true },
          value: null,
          fetching: false,
          failures: 1,
        },
      },
    });
  });

  it('fills the Query cache from it before the first read: every page is ready from the first drawing, and hydrating loads nothing', () =>
    run(
      Effect.gen(function* () {
        const at = Date.now();
        const snapshot = Root.fill(
          Snapshot.init(Root.actor, Root.startAt('/blog/hello')),
          {
            Blog: { outcome: { _tag: 'Loaded', data: BLOG }, at },
            'Blog.Post': { outcome: { _tag: 'Loaded', data: POSTS[0] }, at },
          },
        );
        const cache = yield* QueryCache;
        yield* Root.seed(snapshot).pipe(
          Effect.provideService(QueryCache, cache),
        );
        const app = (yield* Runtime.scoped(Root.actor, {
          snapshot,
          running: false,
          layer: Layer.mergeAll(memory, Layer.succeed(QueryCache, cache)),
        } as never)) as Runtime;
        const played: Array<unknown> = [];
        app.subscribe((entries) => void played.push(...entries));
        expect(loaderOf(app, 'Post')).toEqual(ready(POSTS[0]));
        yield* Effect.promise(() => app.start());
        yield* wait(50);
        // Every read started again, found its answer, and set nothing new.
        expect(played).toEqual([]);
        expect(calls).toEqual({});
        // Back to it later is at once too.
        push(app, Routes.Home());
        yield* settle;
        send(app, { _tag: 'Went', by: -1 });
        yield* settle;
        expect(router(app).pending).toBeNull();
        expect(loaderOf(app, 'Post')).toEqual(ready(POSTS[0]));
        expect(calls).toEqual({});
      }),
    ));
});

describe('a page a server drew, hydrated', () => {
  /** The app started from what the server drew at `url`, its Query cache filled from it first, and every entry it plays after. */
  const hydrated = (url: string, served: Parameters<typeof Root.fill>[1]) =>
    Effect.gen(function* () {
      const snapshot = Root.fill(
        Snapshot.init(Root.actor, Root.startAt(url)),
        served,
      );
      const cache = yield* QueryCache;
      yield* Root.seed(snapshot).pipe(Effect.provideService(QueryCache, cache));
      const app = (yield* Runtime.scoped(Root.actor, {
        snapshot,
        running: false,
        layer: Layer.mergeAll(memory, Layer.succeed(QueryCache, cache)),
      } as never)) as Runtime;
      const played: Array<unknown> = [];
      app.subscribe((entries) => void played.push(...entries));
      yield* Effect.promise(() => app.start());
      return { app, played };
    });

  it('fetches nothing for a page whose Stale time is 0, its answer stale long since; the next reload loads it', () =>
    run(
      Effect.gen(function* () {
        const { app, played } = yield* hydrated('/stats', {
          Stats: {
            outcome: { _tag: 'Loaded', data: { visits: 7 } },
            at: Date.now() - 60_000,
          },
        });
        yield* wait(250);
        expect(played).toEqual([]);
        expect(calls).toEqual({});
        expect(loaderOf(app, 'Stats')).toEqual(ready({ visits: 7 }));
        // From then on, the Stale time rules.
        send(app, { _tag: 'Reloaded' });
        yield* settle;
        expect(calls).toEqual({ Stats: 1 });
        expect(loaderOf(app, 'Stats')).toEqual(ready({ visits: 3 }));
      }),
    ));

  it('keeps a page the server drew not found, and runs its Loader not again', () =>
    run(
      Effect.gen(function* () {
        const at = Date.now();
        const { app, played } = yield* hydrated('/blog/gone', {
          Blog: { outcome: { _tag: 'Loaded', data: BLOG }, at },
          'Blog.Post': { outcome: { _tag: 'NotFound' }, at },
        });
        yield* wait(250);
        expect(played).toEqual([]);
        expect(calls).toEqual({});
        expect(loaderOf(app, 'Post')).toEqual(failed('Not found', true));
      }),
    ));
});

describe('a page with a Stale time', () => {
  const Feed = Page.define({
    path: '/feed',
    render: 'dynamic',
    staleTime: 80,
    loader: Schema.Struct({ items: Schema.Number }),
  });
  const Begin = Page.define({ path: '/' });
  const Shell = Page.define({ pages: { Begin, Feed } });
  const Fresh = Router.define(Shell);
  const FreshRoot = Router.view(
    Fresh,
    View.make(
      Shell.build({
        pages: { Begin: Begin.build(), Feed: Feed.build() },
      }),
      () => null,
    ),
  );
  const fresh = Loading.memory(
    Fresh,
    Fresh.loaders({
      Feed: () => counted('Feed').pipe(Effect.as({ items: 2 })),
    }),
  );
  const FEED = { items: 2 };
  const open = () => start({ layer: fresh }, FreshRoot);

  it("is its Query's", () => {
    expect(Feed.query.staleTime).toBe(80);
  });

  it('shows a fresh answer and loads nothing', () =>
    run(
      Effect.gen(function* () {
        const app = yield* open();
        push(app, Fresh.Feed());
        yield* settle;
        push(app, Fresh.Begin());
        yield* settle;
        send(app, { _tag: 'Went', by: -1 });
        yield* settle;
        expect(router(app).pending).toBeNull();
        expect(loaderOf(app, 'Feed')).toEqual(ready(FEED));
        expect(calls).toEqual({ Feed: 1 });
      }),
    ));

  it('shows an older answer at once, stale, and loads it again behind it', () =>
    run(
      Effect.gen(function* () {
        const app = yield* open();
        push(app, Fresh.Feed());
        yield* settle;
        push(app, Fresh.Begin());
        yield* wait(200);
        const gate = hold('Feed');
        send(app, { _tag: 'Went', by: -1 });
        yield* settle;
        expect(router(app).pending).toBeNull();
        expect(loaderOf(app, 'Feed')).toEqual(
          ready(FEED, { fetching: true, stale: true }),
        );
        gate();
        yield* settle;
        expect(loaderOf(app, 'Feed')).toEqual(ready(FEED, { stale: false }));
        expect(calls).toEqual({ Feed: 2 });
      }),
    ));

  it('a preload skips a fresh answer, loads an older one again, and the move after it loads nothing', () =>
    run(
      Effect.gen(function* () {
        const app = yield* open();
        send(app, { _tag: 'Preloading', route: Fresh.Feed() });
        yield* settle;
        send(app, { _tag: 'Preloading', route: Fresh.Feed() });
        yield* settle;
        expect(calls).toEqual({ Feed: 1 });
        yield* wait(100);
        send(app, { _tag: 'Preloading', route: Fresh.Feed() });
        yield* settle;
        expect(calls).toEqual({ Feed: 2 });
        push(app, Fresh.Feed());
        yield* settle;
        expect(loaderOf(app, 'Feed')).toEqual(ready(FEED));
        expect(calls).toEqual({ Feed: 2 });
      }),
    ));

  it('a reload loads it again, fresh or not', () =>
    run(
      Effect.gen(function* () {
        const app = yield* open();
        push(app, Fresh.Feed());
        yield* settle;
        send(app, { _tag: 'Reloaded' });
        yield* settle;
        expect(calls).toEqual({ Feed: 2 });
      }),
    ));
});

describe("the router's minimum", () => {
  const Quick = Router.define(App, { minimum: 40 });
  const QuickRoot = Router.view(Quick, AppView);

  it('is how long a loading screen stays at least: 300 unless said', () =>
    run(
      Effect.gen(function* () {
        expect(Routes.options.minimum).toBe(300);
        expect(Quick.options.minimum).toBe(40);
        const open = hold('Blog.Post:hello');
        const slow = yield* start();
        push(slow, Routes.Blog.Post({ slug: 'hello' }));
        yield* wait(200);
        expect(loaderOf(slow, 'Post')).toEqual(PENDING);
        open();
        yield* wait(60);
        // Landed at 150: its loading screen stays until 450.
        expect(loaderOf(slow, 'Post')).toEqual(PENDING);
        yield* wait(300);
        expect(loaderOf(slow, 'Post')).toEqual(ready(POSTS[0]));
        // The same pages, made again by a router whose minimum is 40.
        const fast = yield* start({}, QuickRoot);
        const again = hold('Blog.Post:again');
        push(fast, Quick.Blog.Post({ slug: 'again' }));
        yield* wait(200);
        expect(loaderOf(fast, 'Post')).toEqual(PENDING);
        again();
        yield* wait(60);
        expect(loaderOf(fast, 'Post')).toEqual(ready(POSTS[1]));
      }),
    ));
});

describe('a reload anew', () => {
  /** The Stats page's data counts its loads, so new data is told from old. */
  let version = 0;
  const versioned = Loading.memory(
    Routes,
    Routes.loaders({
      ...loaders,
      Stats: () =>
        counted('Stats').pipe(Effect.map(() => ({ visits: (version += 1) }))),
    }),
  );
  const atStats = Effect.gen(function* () {
    version = 0;
    const app = yield* start({ layer: versioned });
    push(app, Routes.Stats());
    yield* settle;
    expect(loaderOf(app, 'Stats')).toEqual(ready({ visits: 1 }));
    return app;
  });

  it('clears the Query cache, shows what it had up to the delay, then makes the page again, initial at least the minimum', () =>
    run(
      Effect.gen(function* () {
        const app = yield* atStats;
        const page = find(app, 'Stats')!.address;
        const open = hold('Stats');
        send(app, { _tag: 'Reloaded', anew: true });
        yield* settle;
        expect(router(app).pending).toEqual(
          expect.objectContaining({ to: Routes.Stats(), how: 'reload' }),
        );
        expect(loaderOf(app, 'Stats')).toEqual(ready({ visits: 1 }));
        yield* wait(200);
        expect(router(app).pending).toBeNull();
        expect(find(app, 'Stats')!.address).not.toBe(page);
        expect(loaderOf(app, 'Stats')).toEqual(PENDING);
        open();
        yield* wait(50);
        expect(loaderOf(app, 'Stats')).toEqual(PENDING);
        yield* wait(300);
        expect(loaderOf(app, 'Stats')).toEqual(ready({ visits: 2 }));
        // The page joined the load the Router held: nothing ran twice.
        expect(calls['Stats']).toBe(2);
      }),
    ));

  it('swaps in data that comes within the delay, with no loading screen, and drops every answer the cache kept', () =>
    run(
      Effect.gen(function* () {
        const app = yield* atStats;
        const page = find(app, 'Stats')!.address;
        send(app, { _tag: 'Preloading', route: Routes.Blog() });
        yield* settle;
        expect(calls['Blog']).toBe(1);
        send(app, { _tag: 'Reloaded', anew: true });
        yield* settle;
        expect(router(app).pending).toBeNull();
        expect(loaderOf(app, 'Stats')).toEqual(ready({ visits: 2 }));
        // It came in time: the page stays.
        expect(find(app, 'Stats')!.address).toBe(page);
        push(app, Routes.Blog());
        yield* settle;
        expect(calls['Blog']).toBe(2);
      }),
    ));

  it('a move while it is held loads the data it keeps anew too', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'hello' }));
        yield* settle;
        expect(calls).toEqual({ Blog: 1, 'Blog.Post:hello': 1 });
        hold('Blog.Post:hello');
        send(app, { _tag: 'Reloaded', anew: true });
        yield* settle;
        push(app, Routes.Blog());
        yield* settle;
        expect(router(app).pending).toBeNull();
        expect(find(app, 'Post')).toBeUndefined();
        expect(loaderOf(app, 'Blog')).toEqual(ready(BLOG));
        expect(calls['Blog']).toBe(2);
      }),
    ));

  it('held, keeps what is shown past the delay and swaps in the new data in one step', () =>
    run(
      Effect.gen(function* () {
        const app = yield* atStats;
        const open = hold('Stats');
        send(app, { _tag: 'Reloaded', anew: true, hold: true });
        yield* wait(500);
        expect(router(app).pending).toEqual(
          expect.objectContaining({ how: 'reload', hold: true }),
        );
        expect(loaderOf(app, 'Stats')).toEqual(ready({ visits: 1 }));
        open();
        yield* settle;
        expect(router(app).pending).toBeNull();
        expect(loaderOf(app, 'Stats')).toEqual(ready({ visits: 2 }));
        expect(calls['Stats']).toBe(2);
      }),
    ));

  it('held, ends the Command that asked once it lands', () => {
    const Shown = Page.define({
      path: '/',
      render: 'client',
      loader: Schema.Struct({ visits: Schema.Number }),
      model: Schema.Struct({ landed: Schema.Boolean }),
      message: Schema.TaggedUnion({ Renew: {}, Landed: {} }),
    });
    const ShownLive = Shown.build({
      init: () => ({ model: { landed: false } }),
      on: {
        Renew: () => ({
          model: { landed: false },
          command: Command.make('renew', {
            run: () =>
              Navigation.use((navigation) =>
                navigation.reload({ anew: true, hold: true }),
              ).pipe(Effect.as({ _tag: 'Landed' as const })),
          })(),
        }),
        Landed: () => ({ model: { landed: true } }),
      },
    });
    const Top = Page.define({ pages: { Shown } });
    const Held = Router.define(Top);
    let visits = 0;
    const heldLoading = Loading.memory(
      Held,
      Held.loaders({
        Shown: () =>
          counted('Shown').pipe(Effect.map(() => ({ visits: (visits += 1) }))),
      }),
    );
    const HeldRoot = Router.view(
      Held,
      View.make(Top.build({ pages: { Shown: ShownLive } }), () => null),
    );
    return run(
      Effect.gen(function* () {
        const app = yield* start({ layer: heldLoading }, HeldRoot);
        // Past the minimum its first loading screen stays.
        yield* wait(400);
        const open = hold('Shown');
        app.at(find(app, 'Shown')!.address)!.send({ _tag: 'Renew' });
        yield* wait(500);
        expect(find(app, 'Shown')!.model).toEqual({ landed: false });
        expect(loaderOf(app, 'Shown')).toEqual(ready({ visits: 1 }));
        open();
        yield* settle;
        expect(loaderOf(app, 'Shown')).toEqual(ready({ visits: 2 }));
        expect(find(app, 'Shown')!.model).toEqual({ landed: true });
      }),
    );
  });

  it('is the Command Router.reload({ anew: true })', () => {
    expect(Router.reload({ anew: true })).toEqual(
      expect.objectContaining({ name: 'reload', args: { anew: true } }),
    );
    expect(Router.reload()).toEqual(
      expect.objectContaining({ name: 'reload', args: {} }),
    );
  });
});

describe('a Query cache that keeps nothing no one reads, maxEntries 0', () => {
  it('never answers Back with the copy an earlier visit kept: Back waits on the Loader', () => {
    calls = {};
    gates = {};
    breaks = new Set();
    titles = {};
    return Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const app = yield* start();
          push(app, Routes.Blog.Post({ slug: 'hello' }));
          yield* settle;
          expect(loaderOf(app, 'Post')).toEqual(ready(POSTS[0]));
          push(app, Routes.Home());
          yield* settle;
          // Another person's data now, as after a sign-in.
          titles['hello'] = 'Theirs';
          const open = hold('Blog.Post:hello');
          send(app, { _tag: 'Went', by: -1 });
          yield* settle;
          expect(router(app).pending).not.toBeNull();
          expect(find(app, 'Post')).toBeUndefined();
          open();
          yield* settle;
          expect(loaderOf(app, 'Post')).toEqual(
            ready({ ...POSTS[0], title: 'Theirs' }),
          );
          expect(calls['Blog.Post:hello']).toBe(2);
        }),
      ).pipe(Effect.provide(QueryCache.layer({ maxEntries: 0 }))),
    );
  });
});

describe('a page whose query a Schema decodes to no JSON, as a Date', () => {
  const Since = Page.define({
    path: '/since',
    render: 'dynamic',
    query: { since: Schema.optionalKey(Schema.DateFromString) },
    loader: Schema.Struct({ since: Schema.NullOr(Schema.String) }),
  });
  const Top = Page.define({ pages: { Since } });
  const Dated = Router.define(Top);
  const datedLoading = Loading.memory(
    Dated,
    Dated.loaders({
      Since: ({ since }) =>
        counted('Since').pipe(
          Effect.as({ since: since ? since.toISOString() : null }),
        ),
    }),
  );
  const DatedRoot = Router.view(
    Dated,
    View.make(Top.build({ pages: { Since: Since.build() } }), () => null),
  );
  const ISO = '2024-01-02T00:00:00.000Z';

  it('reads its Loader, keyed by its args encoded', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start(
          {
            layer: datedLoading,
            input: DatedRoot.startAt(`/since?since=${ISO}`),
          },
          DatedRoot,
        );
        // Its first loading screen stays the Router's minimum.
        yield* wait(400);
        expect(loaderOf(app, 'Since')).toEqual(ready({ since: ISO }));
        const page = find(app, 'Since')!;
        expect(page.data?.['loader']?.key).toBe(`{"since":"${ISO}"}`);
      }),
    ));

  it('hydrates from what a server drew, keyed the same: nothing loads', () =>
    run(
      Effect.gen(function* () {
        const at = Date.now();
        const snapshot = DatedRoot.fill(
          Snapshot.init(
            DatedRoot.actor,
            DatedRoot.startAt(`/since?since=${ISO}`),
          ),
          { Since: { outcome: { _tag: 'Loaded', data: { since: ISO } }, at } },
        );
        const cache = yield* QueryCache;
        yield* DatedRoot.seed(snapshot).pipe(
          Effect.provideService(QueryCache, cache),
        );
        const app = (yield* Runtime.scoped(DatedRoot.actor, {
          snapshot,
          running: false,
          layer: Layer.mergeAll(datedLoading, Layer.succeed(QueryCache, cache)),
        } as never)) as Runtime;
        const played: Array<unknown> = [];
        app.subscribe((entries) => void played.push(...entries));
        expect(loaderOf(app, 'Since')).toEqual(ready({ since: ISO }));
        yield* Effect.promise(() => app.start());
        yield* wait(50);
        expect(played).toEqual([]);
        expect(calls).toEqual({});
      }),
    ));
});

describe('a Redirect from the page on screen, loaded behind it', () => {
  it('does not take over a move held to another page', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        push(app, Routes.Blog.Post({ slug: 'hello' }));
        yield* settle;
        const open = hold('Stats');
        push(app, Routes.Stats());
        yield* settle;
        expect(router(app).pending?.to).toEqual(Routes.Stats());
        send(app, {
          _tag: 'Redirected',
          route: Routes.Blog.Post({ slug: 'again' }),
        });
        expect(router(app).pending?.to).toEqual(Routes.Stats());
        open();
        yield* settle;
        expect(find(app, 'Stats')).toBeDefined();
      }),
    ));
});
