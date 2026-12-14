# Rebuild spec: routing, start, PWA

Temporary. The build follows this file; the cleanup wave deletes it once
`CONTEXT.md`, the README and `docs/routing.md`, `docs/start.md` say the same.
The decision is [ADR 0058](../adr/0058-an-app-is-a-shell-and-static-pages-and-its-routes-are-written-apart-from-its-actors.md).

Branch: `t3/replica-and-kabuki-core`. No other branch, no PR. Every agent
commits its own work, often.

## 0. Rules for every agent

- Read `AGENTS.md` at the repo root, `foundation/AGENTS.md`, and the
  `AGENTS.md` of every folder you change. For Kabuki apps use the
  `kabuki-guidelines` skill; for screens, `web-platform-guidelines`.
- Words: use `foundation/kabuki/CONTEXT.md`. New words are in section 9 here.
- Commit only your own paths: `git add <paths you own>` then `git commit`.
  Never `git add -A`, `git add .`, `git stash`, `git reset`, `git checkout --`
  on files you do not own. If `.git/index.lock` exists, wait a few seconds
  and try again. Message style: `feat(kabuki): …`, `refactor(…)`, ending with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Before each commit: `pnpm -F <package> lint` and `pnpm -F <package> test`
  for each package you touched. Agents run in parallel in one worktree: a
  type error in a file another agent owns is theirs; note it and go on.
- Do not change `foundation/kabuki/package.json` exports: every export below
  already exists, pointing at a stub (section 8). Do not change dependencies
  or run `pnpm install` unless you are the only agent in your wave; if you
  need one in a parallel wave, finish everything else and say so in your
  report.
- `foundation/kabuki/monoverse.json` (its import doors) is shared: add
  only the area or doors for the folders you own, and commit that file at
  once in a commit of its own. If another agent's lines are in it when you
  commit, keep them; say so in the message.
- Lint (`pnpm -F <package> lint`) runs `vp check`, `tsc` and monoverse:
  monoverse forbids `//` comments in code (say it in a name, a type or a
  test; JSDoc on exports is the house style) and checks import doors.
- Tests use vitest, beside the code in `tests/` folders, as the package
  already does. Prefer pure tests; jsdom where a DOM is needed.
- Keep every folder to at most three parts (files or folders, not counting
  `index.ts`, `public.ts`, `types.ts` and `tests/`). Short files. Plain names.

## 1. Folder tree

```
foundation/kabuki/src/
├── core/ react/ fake/              unchanged (fake/play.ts: see 6.10)
├── pwa/                            final home, @kestack/kabuki/pwa
│   ├── build/                      what the build and the worker share, and the Vite half
│   │   ├── config/                 pure, no node, no DOM
│   │   │   ├── config.ts           PwaOptions Schema and defaults            (~170)
│   │   │   ├── manifest.ts         the web app manifest from the options    (~110)
│   │   │   ├── presets.ts          'app' | 'content' runtime rules          (~45)
│   │   │   ├── strategy.ts         rule matching, kinds                      (~110)
│   │   │   ├── version.ts          buildId, canonical JSON, fnv1a            (~80)
│   │   │   ├── commands.ts         messages between page and worker          (~60)
│   │   │   └── pages.ts            PagesManifest Schema (section 5.6)        (~50)
│   │   └── vite/                   node: precache, sw bundle, headers, client module, dev
│   │       └── …                   moved from web-platform/src/app/pwa/vite  (~600)
│   ├── worker/                     the Service Worker runtime
│   │   ├── precache/               shell + assets                            (~200)
│   │   ├── requests/               navigation → shell, runtime strategies    (~250)
│   │   └── worker.ts               install, activate, messages, pages cache  (~150)
│   ├── page/                       the browser side, headless
│   │   ├── status/                 registration, PwaStatus, update, fake     (~350)
│   │   ├── head/                   PwaHead, pwaHead, splash                  (~180)
│   │   └── extras/                 display mode, install, online, storage, pages (~350)
│   ├── public.ts                   @kestack/kabuki/pwa
│   ├── fake.ts                     @kestack/kabuki/pwa/fake
│   ├── worker.ts                   @kestack/kabuki/pwa/worker (the SW bundle's entry imports it)
│   ├── vite.ts                     @kestack/kabuki/pwa/vite (used by start's plugin, and by
│   │                               web-platform's old app() until the cleanup)
│   └── types.ts                    @kestack/kabuki/pwa/types
│
└── next/                           temporary: moves to src/routing and src/start in wave 5
    ├── routing/                    @kestack/kabuki/next/routing
    │   ├── route/                  the URL tree: no Actor, no React
    │   │   ├── route.ts            Route.at, Router.define, the Route value, its Schema (~300)
    │   │   ├── url.ts              read(url) and path(route), base, redirects, data urls (~200)
    │   │   └── metadata.ts         Metadata, merge, tags (keep today's type)  (~110)
    │   ├── router/                 the Router Actor: no React
    │   │   ├── actor.ts            Router Actor per routes: Model, Messages, Workers, Provides (~300)
    │   │   ├── adapter.ts          Adapter service, memory(), browser({ base }) (~150)
    │   │   └── navigation.ts       Navigation service, Router.push/... Commands, blockers, StaticData loader (~200)
    │   ├── mount/                  the bridge to Actors and React
    │   │   ├── mount.tsx           Router.mount: derived Definitions, Routed   (~350)
    │   │   ├── outlet.tsx          Outlet, Link, useRouter, useBlocker, contexts (~300)
    │   │   └── effects.ts          head (title, meta) and scroll restoration    (~150)
    │   ├── public.ts
    │   └── types.ts
    └── start/                      @kestack/kabuki/next/start
        ├── app/
        │   ├── app.ts              Start.app                                  (~100)
        │   ├── document.tsx        Start.Head, Start.Scripts, the default Document, StartContext (~200)
        │   └── client.tsx          boot: create or hydrate #root              (~120)
        ├── render/
        │   ├── static.ts           Start.static, Start.notFound               (~150)
        │   ├── render.tsx          render(url), shell(), the renderer         (~250)
        │   └── cloudflare.ts       the CDN Worker                             (~150)
        ├── vite/
        │   ├── vite.ts             start({ … }): dev middleware, the build pipeline (~350)
        │   ├── entries.ts          virtual modules                            (~100)
        │   └── lazy.ts             View.lazy ids, manifest reading (from today's start/vite) (~150)
        ├── public.ts               @kestack/kabuki/next/start
        ├── static.ts               @kestack/kabuki/next/start/static
        ├── vite.ts                 @kestack/kabuki/next/start/vite
        └── types.ts                @kestack/kabuki/next/start/types
```

Imports point one way:
`route → effect`; `router → route, core`; `mount → router, route, react`;
`pwa/build/config → effect`; `pwa/worker → pwa/build/config`;
`pwa/page → pwa/build/config, react, fake`; `pwa/build/vite → config, vite, node`;
`start → routing, pwa, react, core`. Nothing imports `start` except apps.
Nothing in `next/` imports old `src/routing`, `src/start` or `src/query`.

## 2. `route/`: the URL tree

### 2.1 Writing it

```ts
import { Schema } from 'effect';
import { Route, Router } from '@kestack/kabuki/next/routing';

export const routes = Router.define(
  {
    Home: Route.at('/'),
    Projects: Route.at('/projects/:id', {
      params: { id: Schema.FiniteFromString },
      children: {
        Task: Route.at('/tasks/:task'), // params default to Schema.String
        Files: Route.at('/files'),
      },
    }),
    Blog: Route.at('/blog', {
      data: BlogIndex, // a Schema: this Route has Static Data
      metadata: { title: 'Blog' },
      children: {
        Post: Route.at('/:slug', {
          data: Post,
          metadata: ({ params, data }) => ({
            title: data?.title ?? params.slug,
          }),
        }),
      },
    }),
    Settings: Route.at('/settings', {
      query: { tab: Schema.optionalKey(Schema.String) },
    }),
  },
  {
    base: '/', // default '/'
    metadata: { title: 'Acme' }, // the root's, under every Route's
    notFound: { title: 'Not found', robots: 'noindex' },
    redirect: {
      '/posts/:slug': (r, { slug }) => r.Blog.Post({ slug }),
    },
  },
);
```

### 2.2 Types and signatures

```ts
/** Each path param's Schema: decoded from the URL's text. */
type ParamSchema = Schema.Codec<any, string>;

interface RouteOptions<Path extends string> {
  /** One per `:name` in `Path`; a name with none is `Schema.String`. Naming a param the path lacks is a type error. */
  readonly params?: { readonly [K in ParamNames<Path>]?: ParamSchema };
  /** The query this Route reads: fields whose encoded side is `string` or absent. */
  readonly query?: Schema.Struct.Fields;
  /** `'whole'`: keep the URL's whole query, as written, in the Route's `search` and its match's. */
  readonly search?: 'whole';
  /** The Schema of this Route's Static Data. Its encoded side must be JSON. */
  readonly data?: Schema.Top;
  readonly metadata?:
    | Metadata
    | ((at: { params; query; data: Data | undefined }) => Metadata);
  /** Routes under this one: keys are PascalCase; their paths are relative to this one. */
  readonly children?: Readonly<Record<string, RouteDefinition>>;
}

declare const Route: {
  at<const Path extends string, const O extends RouteOptions<Path> = {}>(
    path: Path,
    options?: O,
  ): RouteDefinition<Path, O>;
};

interface RouterOptions<C> {
  readonly base?: string;
  readonly metadata?: Metadata;
  readonly notFound?: Metadata;
  /** Paths that are never a place, by pattern, each to the Route it becomes. Followed as a replace. */
  readonly redirect?: Readonly<
    Record<
      string,
      (routes: Makers<C>, params: Record<string, string>) => RouteOf<C>
    >
  >;
}

declare const Router: {
  define<const C extends Readonly<Record<string, RouteDefinition>>>(
    children: C,
    options?: RouterOptions<C>,
  ): Routes<C>;
  // mount, Outlet, Link, push… are added by mount/ and router/ (sections 3, 4)
};
```

A path is a sequence of segments: static text, `:name`, or a final `*name`
(the rest, a splat, decoded as `Schema.String`). A child's path is joined to
its parent's: `Projects` `/projects/:id` + `Task` `/tasks/:task` is
`/projects/:id/tasks/:task`. A child path `/` is not allowed: the parent
itself is the index (its `child` is `null`, and the parent View's
`<Router.Outlet fallback>` draws).

Matching: most specific wins. Static segments beat params beat splats, then
longer beats shorter. A trailing slash is removed (and the URL replaced).
Two Routes with the same pattern fail `Router.define` with an error naming
both. A query key a Route does not declare is dropped (kept in nothing),
unless the Route has `search: 'whole'`: then the whole query, keys named or
not, repeated or not, is its `search` string, its URL stays as written, and
its `query` fields are read from it too. A signed query someone else writes,
such as an OAuth authorization's, needs it.

### 2.3 The Route value

```ts
/** One Route level, tagged by its key; `child` is the Route under it or null. */
type RouteOf<C> = {
  [K in keyof C]: {
    readonly _tag: K;
    readonly params: OwnParams<C[K]>; // decoded, only this level's own params
    readonly query: QueryOf<C[K]>; // decoded, this level's own query
    readonly child: RouteOf<ChildrenOf<C[K]>> | null; // never for a leaf
  };
}[keyof C];
```

A Route is plain data and JSON-safe once encoded. `routes.schema` is its
Schema (a recursive tagged union), used by the Router's Model.

### 2.4 `Routes<C>`: what `Router.define` gives

```ts
interface Routes<C> extends Makers<C> {
  /** `routes.Blog.Post({ slug })`: every param down to it and every query field on the way, one object. A param and a query field with one name is a type error at define. */
  readonly schema: Schema.Codec<RouteOf<C>, Encoded>;
  readonly base: string; // normalised: '' or '/app'
  read(url: string): Read<C>; // url with or without base, origin ignored
  path(route: RouteOf<C>, options?: { hash?: string }): string; // base + path + ?query
  /** Every Route definition, flat, root-first: name 'Blog.Post', pattern, param names, hasData, metadata. */
  readonly list: ReadonlyArray<RouteInfo>;
  /** Each Route level that has Static Data, root first: its name and the file. */
  dataOf(
    route: RouteOf<C>,
  ): ReadonlyArray<{ readonly name: string; readonly url: string }>;
  /** Metadata for a Route, merged root → leaf; `data` by data url, undefined while it is loading. */
  metadata(route: RouteOf<C> | null, data: (url: string) => unknown): Metadata;
}

type Read<C> =
  | {
      readonly _tag: 'Found';
      readonly route: RouteOf<C>;
      readonly path: string;
    }
  | { readonly _tag: 'Redirect'; readonly to: RouteOf<C> } // from `redirect`, or a non-canonical URL
  | { readonly _tag: 'NotFound'; readonly path: string };
```

`Makers<C>`: `routes.Projects({ id: 4 })`, `routes.Projects.Task({ id: 4, task: 'a' })`.
Each maker also carries `.info` (its `RouteInfo`) so mount can read it.

Static Data file of a Route level: `base + '/_data' + (levelPath === '/' ? '/index' : levelPath) + '.json'`,
where `levelPath` is the concrete path down to and including that level, no
query. `/blog` → `/_data/blog.json`; `/blog/hello` → `/_data/blog/hello.json`.
Params are encoded with `encodeURIComponent` per segment.

Metadata: today's `Metadata` type and `merge`/`tagsOf` (copy
`src/routing/page/route/metadata.ts`). Merge order: `options.metadata`, then
each level root → leaf; `openGraph` merges by field. A not-found read merges
`options.notFound` over `options.metadata`.

## 3. `router/`: the Router Actor

### 3.1 Model

One Router Actor per `routes`, made by `routerOf(routes)` (internal; mount
calls it). `Actor.define('Router', …)`:

```ts
input:  { url: Schema.String, data: Schema.optional(Schema.Record(Schema.String, Schema.Json)) }
model: {
  entries: Array<{ key: string; url: string; route: Route | null; notFound: string | null }>,
  at: number,                                         // index into entries
  move: { kind: 'load' | 'push' | 'replace' | 'back' | 'forward'; from: number | null },
  data: Record<url, { _tag: 'Ready'; value: Json } | { _tag: 'Failed'; message: string }>,
}
message:
  Pushed   { url, replace: boolean }       // from Navigation; url already canonical
  Arrived  { url, key: string | null }      // the Adapter moved (popstate); key finds a known entry
  Loaded   { url: data url, value: Json }
  NotLoaded{ url: data url, message }
  Retried  { url: data url }                // drops a Failed entry so it loads again
```

- `init({ url, data })`: read the url; a `Redirect` lands at its target;
  one entry, key `'0'`, `move.kind 'load'`; `data` seeds the map with `Ready`.
- Keys: `String(n)` from a counter held in the Model (`next: number`), so
  Replay gives the same keys.
- `Pushed`: read the url. Push adds an entry after `at` and drops the ones
  after it; replace swaps the entry at `at` with a new key. Command: write
  the URL to the Adapter (`push` / `replace`), unless the Adapter already
  shows it.
- `Arrived`: an entry with that key → `at` moves to it, kind `back` or
  `forward` by index; none → a new entry pushed (kind `push`).
- Static Data kept: only urls some entry within 5 of `at` needs; the rest
  are dropped after each move, so the Snapshot stays small.
- **Data is Model, encoded JSON.** It is decoded where it is read (mount),
  through a `WeakMap` keyed by the JSON object, so one file decodes once.

### 3.2 Workers (all skipped in `mode: 'snapshot'`, as core does)

- `url`: listens to the Adapter; on a change, Sends `Arrived`. On start, if
  the Adapter's URL is not the current entry's (after a Fork), replaces the
  Adapter's URL once.
- `load`, an `each` Worker keyed by every data url the current entry needs
  that is not in `data`: asks `StaticData.get(url)` and Sends `Loaded` or
  `NotLoaded`.

`navigating` is not stored: it is true while the current entry needs a data
url that is absent from `data`. `useRouter` works it out.

### 3.3 Adapter

```ts
interface AdapterShape {
  url(): string;                         // path + search + hash, base included
  key(): string | null;                  // from history.state
  listen(changed: () => void): () => void;
  push(url: string, key: string): void;
  replace(url: string, key: string): void;
  go(delta: number): void;
}
class Adapter extends Context.Service<Adapter, AdapterShape>()('@kestack/kabuki/routing/Adapter') {}
Router.memory(url?: string): Layer<Adapter>      // the default when none is given
Router.browser(): Layer<Adapter>                 // history API; sets history.scrollRestoration = 'manual'
```

`browser` keeps `{ key, index }` in `history.state` so a blocked Back can be
undone with `go`. The Router reads `Effect.serviceOption(Adapter)` and falls
back to memory, so a story or test needs none.

### 3.4 StaticData and Navigation

```ts
class StaticData extends Context.Service<StaticData, {
  get(url: string): Effect<Json, StaticDataError>;   // one fetch per url at a time, kept 30 s for a preload
  preload(url: string): void;
}>()('@kestack/kabuki/routing/StaticData') {}
// default: fetch(url, { credentials: 'same-origin' }), JSON; 404 → StaticDataError('NotFound')

class Navigation extends Context.Service<Navigation, {
  push(route: Route, options?: MoveOptions): Effect<void>;
  replace(route: Route, options?: MoveOptions): Effect<void>;
  back: Effect<void>;
  forward: Effect<void>;
  go(delta: number): Effect<void>;
  preload(route: Route): Effect<void>;   // its lazy Views and its Static Data
}>()('@kestack/kabuki/routing/Navigation') {}

interface MoveOptions { readonly hash?: string; readonly resetScroll?: boolean }

// Commands for Updates, as today:
Router.push(route, options?)  Router.replace(route, options?)
Router.back()  Router.forward()  Router.preload(route)
```

The Router Provides `Navigation` to everything below it. Navigation checks
the blockers (3.5) and then Sends `Pushed` to the Router. Scroll is saved
before the Send (section 4.5).

### 3.5 Blockers

Kept outside the Snapshot, in the Navigation service's Layer.

```ts
function useBlocker(
  when: boolean | ((to: { url: string; kind: MoveKind }) => boolean),
): Blocker;
type Blocker =
  | { readonly state: 'idle' }
  | {
      readonly state: 'blocked';
      readonly to: { url: string; kind: MoveKind };
      proceed(): void;
      reset(): void;
    };
```

- A push or replace that a blocker stops is held; `proceed` makes it,
  `reset` drops it.
- Back or forward: the browser has moved already. The `url` Worker sees a
  blocker, undoes it with `adapter.go(-delta)` from the indexes in
  `history.state`, and holds it; `proceed` calls `go(delta)` with blocking
  skipped once.
- While any blocker with `when === true` is mounted, `beforeunload` asks.
- Never blocks a Router in `mode: 'snapshot'`.

## 4. `mount/`: joining Routes to Actors

### 4.1 Writing it

```tsx
export const App = Router.mount(routes, {
  view: AppView, // optional: the root layout; none draws <Router.Outlet />
  notFound: NotFoundView, // ComponentType<{ path: string }>; plain text by default
  error: ErrorView, // the default error View for every Route
  routes: {
    Home: { view: HomeView },
    Projects: {
      view: ProjectView,
      props: ({ params }) => ({ id: params.id }),
      routes: {
        Task: {
          view: View.lazy(TaskLive, () => import('./task.view.tsx')),
          props: ({ params }) => ({ task: params.task }),
        },
        Files: { view: FilesView, error: FilesError },
      },
    },
    Blog: {
      layout: BlogChrome, // no Actor: a component around <Router.Outlet />
      pending: <Spinner />,
      routes: {
        Post: { view: PostView, props: ({ data }) => ({ post: data }) },
      },
    },
    Settings: {
      view: SettingsView,
      props: ({ query }) => ({ tab: query.tab ?? 'general' }),
    },
  },
});
```

### 4.2 The tree's type

```ts
interface Match<D> {
  readonly params: AllParams<D>; // every param down to this Route, decoded
  readonly query: AllQuery<D>; // every query field down to it, decoded
  readonly data: DataOf<D>; // its own Static Data, decoded; `never` with none
}

type Node<D, A extends AnyActor> = (
  | ({ readonly view: ViewOf<A> | LazyView<A> } & PropsOf<A, Match<D>> & // `props` required iff the Actor declares Props; omitted iff none
      InputOf<A, Match<D>>) // `input` likewise, read once when the Instance is made
  | {
      readonly layout?: ComponentType<{
        readonly children: ReactNode;
        readonly match: Match<D>;
      }>;
    }
) & {
  readonly error?: ComponentType<ErrorProps>;
  readonly pending?: ReactNode; // drawn while its Static Data loads; nothing by default
} & (HasChildren<D> extends true
    ? { readonly routes: Tree<ChildrenOf<D>> }
    : { readonly routes?: never });

type Tree<C> = { readonly [K in keyof C]-?: Node<C[K], any> }; // every key required, no extra key

interface ErrorProps {
  readonly error: unknown;
  readonly retry: () => void;
}
```

A missing Route, an extra key, a Props function returning the wrong shape, a
Props function for an Actor with no Props, or none for one that has them, is
a type error. Add type tests (`*.test-d.ts` or `expectTypeOf`) for each.

The root `view`'s Actor gets no `props` from a Route; it may declare none,
or its Props must all be optional.

### 4.3 What mount builds

For every node it makes an **Actor for the Route**:

- With `view`: the View's Actor (`view.actor`), with a **derived
  Definition**: a copy of its `ActorDefinition` whose Props Schema has one
  more field, `route: RouteNodeSchema`, and whose `children` gain one slot per
  child Route in every State (`'*'` and each State's), named the child
  Route's key (`Task`). A slot name the Actor already uses fails mount with
  an error naming both.
- With `layout` or nothing: a generated Actor `Route:<Name>`
  (`Actor.define` + `build` with no Model), whose View draws the layout
  around `<Router.Outlet />`.

The Router Actor has one slot, `app`: the root's Actor, derived the same way.

`route` (the field mount adds to Props, hidden from the Actor's own types):

```ts
type RouteNode = {
  readonly name: string; // 'Projects.Task'
  readonly params: Record<string, string>; // this level's own, encoded
  readonly query: Record<string, string>; // this level's own, encoded
  readonly data: DataState | null; // null when the Route has no Static Data
  readonly child: RouteNode | null;
  readonly notFound: string | null; // only at the root
};
```

A child Route's slot is `kind: 'while'`, keyed:

- `keys(held)`: `[key]` when `held.props.route.child?.name` is this Route,
  and its `data` is null or `Ready`; else `[]`. `key` is the canonical JSON
  of every param down to this Route, encoded. So new params make a new
  Instance, a new query keeps it.
- `props(held, key)`: the node's `props(match)` (or `{}`), plus
  `route: held.props.route.child`. `match` decodes params, query and data
  (data through the WeakMap of 3.1).
- `input`: the node's `input(match)`, or none.

The Router hands `app` its Props as `{ route: rootNode }`, built from the
current entry and `data`. Equal Props keep the Instance (core compares with
`Equal.equals`).

Since the Route Actors are real Children, a parent's Provides reach every
Route under it, the Path of a Route Instance is `Router/app/Projects:…/Task:…`,
and a Snapshot draws any past page with its data.

### 4.4 `Routed`: what mount returns

```ts
type Routed<R> = ViewOf<RouterActor<R>> & {
  readonly routes: R;
  /** The Router's Input at a URL; the browser's location when none. Used by Story.headless. */
  startAt(url?: string, data?: Record<string, Json>): RouterInput;
  /** Load the code of every lazy View on this URL's or Route's chain, and its Static Data. */
  preload(to: string | RouteOf<R>): Promise<void>;
};
```

`Routed` keeps today's `startAt` contract, so `fake/play.ts`'s `AppRoot`
works unchanged.

### 4.5 React parts (`outlet.tsx`, `effects.ts`)

```ts
Router.Outlet: (props: { fallback?: ReactNode }) => ReactNode;
```

Reads the Instance of the View it is in (mount wraps every node's View in a
context provider), looks at `instance.props.route.child`:

- `null` and the root is not-found → the `notFound` View;
- `null` → `fallback`;
- its `data` `Failed` → the error View with `retry` sending `Retried`;
- its `data` absent → its `pending`;
- else its Instance (`useChild`) drawn by its node's View, inside an error
  boundary (its own `error`, else the nearest above, else mount's, else a
  plain message) and `<Suspense fallback={pending}>` for lazy Views.
  In development, a View whose route has a child but that never drew an
  Outlet logs one warning.

```ts
Router.Link: (props: AnchorHTMLAttributes & {
  to: Route; replace?: boolean; hash?: string; resetScroll?: boolean;
  preload?: 'intent' | 'viewport' | false;        // 'intent' by default
  exact?: boolean;                                 // data-active only for the same Route
}) => ReactNode;
```

Draws `<a href={routes.path(to)}>`, `data-active` when the current Route is
`to` or under it. A plain left click with no modifier on a same-origin link
calls `navigation.push`. `intent` preloads after 50 ms of hover or on focus
or touchstart; `viewport` once it is in view.

```ts
function useRouter<R = Routes<any>>(): {
  readonly route: RouteOf<R> | null;
  readonly notFound: string | null;
  readonly navigating: boolean;
  readonly move: Move;
  push;
  replace;
  back;
  forward;
  preload; // as Navigation, returning void
  href(route): string;
};
Router.useBlocker; // 3.5
```

`effects.ts`, run only when the App draws live (`AppContext.live`), never
while Seeking:

- **Head**: after each change of the current entry or its data,
  `document.title` and every `[data-kabuki]` `<meta>`/`<link>` from
  `routes.metadata`. Static drawing writes the same tags (section 6).
- **Scroll**, about 70 lines: positions in `sessionStorage` under
  `kabuki:scroll:<entry key>`: the window and every element with
  `data-scroll-id`, saved before a move and on `pagehide`. After a move
  lands: `push`/`replace` → the `hash` element, else top, unless
  `resetScroll: false`; `back`/`forward`/`load` → put back what was saved.

## 5. PWA (`src/pwa`)

### 5.1 Move map from `platform/web-platform/src/app/pwa`

| From                                                                                                                                 | To                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `shared/build/*`                                                                                                                     | `pwa/build/config/version.ts`                                                                                                                                                                                                                                                              |
| `shared/config/config.ts`, `manifest/`, `presets.ts`, `strategy/`                                                                    | `pwa/build/config/`                                                                                                                                                                                                                                                                        |
| `shared/commands/`                                                                                                                   | `pwa/build/config/commands.ts`                                                                                                                                                                                                                                                             |
| `vite/**`                                                                                                                            | `pwa/build/vite/**`; virtual ids become `virtual:kabuki/pwa/build` and `virtual:kabuki/pwa/client`                                                                                                                                                                                         |
| `virtual.d.ts`                                                                                                                       | `pwa/build/vite/virtual.d.ts`                                                                                                                                                                                                                                                              |
| `worker/**`                                                                                                                          | `pwa/worker/**`                                                                                                                                                                                                                                                                            |
| `page/status/client/**`, `status.tsx` (provider and hooks only), `update-once.ts`                                                    | `pwa/page/status/`                                                                                                                                                                                                                                                                         |
| `page/status/fake/new-build.ts`                                                                                                      | `pwa/page/status/fake.ts` (export `@kestack/kabuki/pwa/fake`)                                                                                                                                                                                                                              |
| `page/head/**`                                                                                                                       | `pwa/page/head/`                                                                                                                                                                                                                                                                           |
| `page/extras/display-mode`, `install/install.ts`, `ios.ts`, `media-query.ts`, `install-dismissal.ts`, `online/online.ts`, `storage/` | `pwa/page/extras/`                                                                                                                                                                                                                                                                         |
| `page/shared/*`                                                                                                                      | beside what uses it in `pwa/page/`                                                                                                                                                                                                                                                         |
| `test/pwa/*` (web-platform)                                                                                                          | `src/pwa/**/tests/` helpers                                                                                                                                                                                                                                                                |
| **Stays in web-platform**                                                                                                            | `page/status/update-prompt.tsx`, `update-toast.ts`, `page/extras/install/install-prompt.tsx`, `install-content.tsx`, `install-prompt.fixture.tsx`, `online/offline-indicator.tsx`, `page/page.tsx` (`Pwa`, `PwaPrompts`), `page/status/fake/layer.ts` (it uses std-toolkit's `OnOutdated`) |

Web-platform's `./pwa` export keeps only what stays, importing the rest from
`@kestack/kabuki/pwa`. Its `./pwa/vite`, `./pwa/worker`, `./pwa/splash`
exports go; `./pwa/fake` keeps the `OnOutdated` layer.

### 5.2 Public API (`@kestack/kabuki/pwa`)

Everything headless today's `page/index.ts` exports, unchanged in name and
behaviour: `PwaProvider`, `usePwa`, `updateToNewest`, `clearRuntimeCache`,
`DisplayMode`, `useDisplayMode`, `Install`, `useInstall`, `InstallState`,
`isIosSafari`, `Online`, `useOnline`, `StoragePersistence`,
`useStoragePersistence`, `PwaHead`, `pwaHead`, `pwaIncluded`, `pwaName`,
`pwaVersion`, `splashHead`, `splashScreens`. Plus `Pwa` pages (5.6).

### 5.3 Precache (changed in wave 3, not in the move)

- Precached: `/_shell.html`, every hashed file under `assets/`, the manifest
  and its icons. Never: any other `.html`, `_data/**`, `_kabuki/**`,
  `sitemap.xml`, `robots.txt`.
- Navigation (`mode === 'navigate'`, not matching `neverCache`) → the
  precached `/_shell.html` (base applied), offline too.
- `/_data/*` → stale-while-revalidate in the runtime cache (`presets.ts`
  rule changes from cache-first).

### 5.4 The kill switch, update flow, version endpoint

Unchanged. `pwaVersion()` stays as it is.

### 5.5 Options

`start({ pwa: PwaOptions | false })`, today's `PwaOptions` (name, theme,
icons, preset, neverCache, precache.exclude, version, dev). `name` is
required when `pwa` is given.

### 5.6 The pages manifest

The build writes `dist/_kabuki/pages.json`:

```ts
const PagesManifest = Schema.Struct({
  version: Schema.Literal(1),
  build: Schema.String, // the PWA build id, or a hash of the client manifest without PWA
  builtAt: Schema.String, // ISO time
  base: Schema.String,
  shell: Schema.String, // '/_shell.html'
  cdn: Schema.Boolean, // true: pages are drawn by the CDN Worker, not files
  pages: Schema.Array(
    Schema.Struct({
      path: Schema.String, // '/blog/hello'
      route: Schema.String, // 'Blog.Post'
      html: Schema.String, // '/blog/hello.html' ('/index.html' for '/'); the URL to fetch in CDN mode
      data: Schema.Array(Schema.String), // its Static Data files, root first
      hash: Schema.String, // fnv1a of html + data, '' in CDN mode
      title: Schema.optional(Schema.String),
      indexable: Schema.Boolean, // false when robots says noindex
    }),
  ),
});
```

Browser side, in `pwa/page/extras/pages.ts`:

```ts
export const Pwa = {
  /** The pages manifest, from the network, else from the cache. */
  pages(): Promise<PagesManifest>,
  /** Ask the Service Worker to keep these pages (their HTML and Static Data) for offline. */
  cachePages(paths: ReadonlyArray<string>): Promise<{ cached: string[]; failed: string[] }>,
  /** Drop pages it kept; 'all' drops every one. */
  dropPages(paths: ReadonlyArray<string> | 'all'): Promise<void>,
  /** The paths it keeps now. */
  cachedPages(): Promise<ReadonlyArray<string>>,
};
```

Worker side: commands `kabuki:pages:cache`, `kabuki:pages:drop`,
`kabuki:pages:list` over `postMessage` with a `MessageChannel` reply (add to
`commands.ts`). Kept pages live in the cache `kabuki-pages`, which survives a
new build. The `/_data/*` rule reads `kabuki-pages` before the runtime cache.
Navigation still answers with the Shell.

## 6. Start (`src/next/start`)

### 6.1 The app entry

```tsx
// src/app.tsx
import { Start } from '@kestack/kabuki/next/start';
export default Start.app({
  routed: App, // Router.mount(…)
  layer: AppLayer, // what the tree Requires, minus Navigation/Adapter/StaticData; type error if short
  name: 'connect',
  document: Document, // ComponentType<{ children: ReactNode }>; Start.Document by default
  around: (app) => <Pwa>{app}</Pwa>, // inside #root, hydrated with the app
  loading: <Splash />, // what the Shell's #root shows before the app draws
  attach: [devtools],
});
```

`Document` is drawn once at the build with `renderToStaticMarkup` and never
hydrated. `children` is where `#root` goes; the plainest Document is:

```tsx
export const Document = ({ children }: DocumentProps) => (
  <html lang="en">
    <head>
      <Start.Head viewport="…" />
    </head>
    <body>
      {children}
      <Start.Scripts />
    </body>
  </html>
);
```

`Start.Head`: charset, viewport, the page's Metadata tags (`data-kabuki`),
the entry CSS, CSS and `modulepreload` for each lazy View drawn on the page,
the entry's `modulepreload`s. `Start.Scripts`: on a static page,
`<script type="application/json" id="__kabuki_data__">{"path":…,"data":{url: json}}</script>`
(escaped `<`), then the entry `<script type="module">`. Both read
`StartContext`, which render and the dev middleware provide.

### 6.2 Booting in the browser (`client.tsx`)

1. Read `#__kabuki_data__`: `{ path, data }` or none.
2. `url` = location without base. `prerendered` = `#root` has children and
   the data script's `path` is the current path.
3. `await routed.preload(url)`.
4. Make `<App />` with `View.app(routed, { layer: Layer.mergeAll(app.layer, Router.browser()), name, attach, input: () => routed.startAt(url, prerendered ? data : undefined) })`, wrapped in `around`.
5. `prerendered` → `hydrateRoot(#root, app)`; else `createRoot(#root).render(app)`, which replaces the Shell's `loading`.
6. With a PWA, register the Service Worker once the app has drawn.

A host that answers an unknown URL with `index.html` that is a drawn page
(Cloudflare's SPA fallback when `/` is static) is handled by step 2: the
path differs, so the app draws fresh.

### 6.3 Static Data and prerender paths

```ts
// src/static.server.ts (optional)
import { Start } from '@kestack/kabuki/next/start/static';

export default Start.static(routes, {
  layer: CmsLive,                                    // Layer<R, E> for the Effects below
  routes: {
    'Blog': { data: () => Effect<BlogIndexEncoded, NotFound | E, R> },
    'Blog.Post': {
      paths: () => Effect<ReadonlyArray<{ slug: string }>, E, R>,
      data: ({ slug }) => Effect<PostEncoded, NotFound | E, R>,
    },
    'Settings': { prerender: false },
  },
});
Start.notFound(): NotFound                             // a data Effect fails with it → 404
```

- A key is a dotted Route name. Every Route with a `data` Schema needs
  `data` (type error otherwise). A Route whose path, down to it, has params
  and is prerendered needs `paths` (build error otherwise, naming it).
  A `paths` entry has every param down to that Route, encoded.
- Prerendered: every Route without params, and every listed path; not the
  ones with `prerender: false` or under one. Without `static.server.ts`,
  nothing is prerendered: the app is its Shell.
- `data` returns the encoded side; render checks it against the Schema and
  fails the build with the Route and path on a mismatch.

### 6.4 `render(url)` (`render.tsx`)

```ts
interface Renderer {
  render(url: string): Promise<Rendered>;
  shell(): Promise<string>;                        // the Document with `loading` in #root
}
type Rendered =
  | { _tag: 'Page'; status: 200 | 404; html: string; path: string; route: string | null;
      data: Readonly<Record<string, Json>>; metadata: Metadata }
  | { _tag: 'Redirect'; status: 308; location: string };
makeRenderer({ app, statics?, manifest }): Renderer
```

Steps: `routes.read(url)`; redirect → `Redirect`; run each data level of
the chain (all at once) with the statics' layer; NotFound → 404 page;
`await routed.preload(url)`; `Runtime.make(routed.actor, { input: routed.startAt(path, data), mode: 'snapshot' })`;
draw `<StartContext value={…}><Document><div id="root">{renderToString(<App runtime/>)}</div></Document></StartContext>`
(the app part with `renderToString`, the Document around it with
`renderToStaticMarkup`), `<!doctype html>` first. Collect lazy View ids drawn
for `Start.Head`.

### 6.5 Dev (`vite dev`)

Plain Vite. One middleware, for a GET that accepts `text/html` and is not a
file: load the app entry with `server.ssrLoadModule`, draw the Shell, pass it
through `server.transformIndexHtml`, answer it. Another for `GET
/_data/*.json` when there is a `static.server.ts`: run that Route level's
`data` and answer JSON (404 on NotFound). Nothing else is drawn on the
server in dev: pages draw in the browser from the Shell. No custom CSS route.

### 6.6 The Vite plugin

```ts
start({
  app?: string,           // 'src/app' by default (extension resolved)
  static?: string,        // 'src/static.server' by default, if it exists
  pwa?: PwaOptions | false,
  cdn?: CdnOptions,       // cloudflare(...) from '@kestack/kabuki/next/start/vite'
  site?: string,          // 'https://acme.dev': needed for sitemap.xml
}): Plugin[]
```

`base` is the routes' `base`; the plugin sets Vite's `base` from the
`routes` it reads at build time, and fails the build if Vite's `base` was set
to something else.

`vite build`, in this order, all in the client build's `closeBundle`/
`buildApp`:

1. **Client**: Vite's own build to `dist/`, with `build.manifest`.
2. **Renderer**: an SSR build of a virtual entry (`virtual:kabuki/start/render`)
   that imports the app and statics and exports `makeRenderer(…)`, to
   `node_modules/.kabuki/render.mjs`; imported in Node.
3. **Shell**: `dist/_shell.html`; also `dist/index.html` unless `/` is prerendered.
4. **Prerender** (with statics, not in CDN mode): every page, 8 at a time:
   `dist/<path>.html` (`/` → `index.html`) and each `dist/_data/….json`
   (written once per url). A failing page fails the build.
5. **Lists**: `dist/_kabuki/pages.json` (5.6; in CDN mode the pages are listed
   but not written); `dist/sitemap.xml` with every `indexable` page when `site`
   is given (warn once when it is not); `dist/robots.txt` (`User-agent: *`,
   `Allow: /`, the sitemap line) unless `public/robots.txt` exists.
6. **CDN Worker** (with `cdn`): nothing to build here: the app's own Worker
   entry imports `virtual:kabuki/start/cdn` and the Cloudflare/Alchemy build
   bundles it.
7. **PWA, last** (with `pwa`): `manifest.webmanifest`, `sw.js` (5.3), the
   virtual client build info.
8. **Headers**: one `dist/_headers`:
   - `/assets/*`: `public, max-age=31536000, immutable`
   - `/sw.js`, `/manifest.webmanifest`, `/_shell.html`, `/index.html`, `/_kabuki/*`: `no-cache`
   - `/_data/*` and `/*.html`: `public, max-age=0, must-revalidate`
   - plus the PWA's own lines, merged.

`View.lazy` ids: keep today's transform (`src/start/vite/lazy.ts`) that adds
`{ id }` to `View.lazy(…)` calls, and read the client manifest for each id's
chunk and CSS.

### 6.7 The CDN Worker (`cloudflare.ts`)

```ts
cloudflare(options?: {
  revalidatePath?: string;          // '/_kabuki/revalidate'
  secret?: string;                  // env var holding the bearer token: 'KABUKI_REVALIDATE_SECRET'
  zone?: string;                    // env var with the zone id for a global purge: 'CF_ZONE_ID'
  purgeToken?: string;              // env var with an API token allowed to purge: 'CF_PURGE_TOKEN'
}): CdnOptions

// virtual:kabuki/start/cdn
export default { fetch(request: Request, env: { ASSETS: Fetcher } & Record<string, string>, ctx): Promise<Response> };
```

- Hashed assets, `sw.js`, the manifest, `_shell.html`, `_kabuki/*`, and any
  file with an extension other than `.html`/`.json` under `_data`: `env.ASSETS`.
- A page GET or a `/_data/*` GET: `caches.default.match`; on a miss,
  `render(path)` once, and `put` both the page and each of its data files
  with `Cache-Control: public, max-age=0, s-maxage=31536000`; answer the one
  asked. 404s with `s-maxage=60`. Redirects as 308.
- `POST revalidatePath` with `Authorization: Bearer <secret>` and
  `{ paths: string[], warm?: boolean }`: for each path, its HTML url and its
  data urls (`routes.dataOf`). `caches.default.delete` each (this data
  center), and, when `zone` and `purgeToken` are set, Cloudflare's purge by
  URL (every data center; needs a custom domain). `warm` draws them again.
- Static Assets are served before a Worker unless `run_worker_first`: a CDN
  app sets it for everything but `/assets/*` (6.9), and its build writes no
  page files, so a purge is never shadowed by a deployed file.

### 6.8 Public exports

- `@kestack/kabuki/next/start`: `Start` (`app`, `Head`, `Scripts`, `Document`), `DocumentProps` type.
- `@kestack/kabuki/next/start/static`: `Start` (`static`, `notFound`).
- `@kestack/kabuki/next/start/vite`: `start`, `cloudflare`.
- `@kestack/kabuki/next/start/types`: every option and result type.
- The client boot lives in a virtual module (`virtual:kabuki/start/client`),
  not an export.

### 6.9 Web-platform's share

- `platform/web-platform/src/app/build/vite/next.ts`, export
  `@kestack/web-platform/app/vite/next`: `app({ name, pwa, react, devtools, site, cdn, … })`
  as today's `app()`, with the new `start` (which owns the PWA). Wave 5
  makes it `app/vite`.
- `platform/web-platform/src/app/document/next.tsx`, export
  `@kestack/web-platform/app/document/next`: `document({ theme, head, lang, prompts, around })`
  returns `{ document, around }` to spread into `Start.app`: the Document
  (Head, FontPreload, Theme.Script, device and no-zoom scripts, PwaHead) and
  the `around` that puts `<Pwa prompts>` around the app inside `#root`.
- `build/alchemy/site.ts`: `Site` gains `assets: 'static' | 'worker-first'`:
  `static` (no `main`, assets only, not-found `single-page-application`),
  `worker-first` (`run_worker_first` for every path but `/assets/*`).

### 6.10 Stories

`Story.headless(app, world, { url })` takes `Routed` as it takes today's
`Router.view` result (`actor`, `startAt`). Keep `fake/play.ts` working
with both until the cleanup; then update its words.

## 7. Migration

### 7.1 Old → new

| Old                                                                                  | New                                                                                                                                  |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `Page.define({ path, params, query, pages, … model, message })`                      | `Route.at(path, { params, query, children })` in `routes.ts`, and `Actor.define(name, { props, model, message })` for the screen     |
| `Page.build({ pages: {…}, … })`                                                      | `Actor.build({ … })`, no `pages`; join in `Router.mount`                                                                             |
| `props.route`, `props.params`, `props.query` on a page                               | the Actor's own `props`, filled by the node's `props(match)`                                                                         |
| `self.children.Post` etc. in a parent View                                           | `<Router.Outlet />`                                                                                                                  |
| `Router.define(App, options)`                                                        | `Router.define({ … }, options)`; no scroll options (always on), no `delay`, no `staleTime`                                           |
| `router.Blog.Post({ slug })`                                                         | `routes.Blog.Post({ slug })`                                                                                                         |
| `Router.view(router, View)` / `Routed.startAt()`                                     | `Router.mount(routes, tree)` / `App.startAt()`                                                                                       |
| `Router.push(route)` Command, `Navigation`                                           | the same names from `@kestack/kabuki/next/routing`                                                                                   |
| `useRouter<typeof router.route.Type>()`                                              | `useRouter<typeof routes>()`                                                                                                         |
| `Router.Link to=…`                                                                   | the same                                                                                                                             |
| `tanstack()` adapter, `useKeepScrollAnchor`, `useElementScrollRestoration`           | gone                                                                                                                                 |
| `loaders.server.ts`, `router.loaders({ … })`, `Start.server(…)`                      | `static.server.ts`, `Start.static(routes, { routes: { … } })` for Static Data and paths; anything per visitor is read in the browser |
| `Page.redirect(…)` from a Loader                                                     | the Actor sends `Router.replace(…)` (or `location.assign` for another origin)                                                        |
| `data.loader`, `Query`, `QueryCache`, `QueryStore`, `Mutation`                       | core `data` and Replica (`@kestack/replica-toolkit`), or a Worker                                                                    |
| `Start.app({ router, view, document, loading, queryCache, layer })`                  | `Start.app({ routed, document, around, loading, layer, name, attach })`                                                              |
| `start({ platform: cloudflare(), app, loaders })` / web-platform `app({ platform })` | `start({ app, static, pwa, cdn, site })` / web-platform `app/vite/next`                                                              |
| `@kestack/web-platform/pwa` headless parts                                           | `@kestack/kabuki/pwa`                                                                                                                |
| `virtual:kabuki-start/worker` in a custom Worker                                     | the Worker serves `env.ASSETS`; `virtual:kabuki/start/cdn` only with `cdn`                                                           |

### 7.2 Per app

- **apps/slides** (routing only): `src/app/actor.ts` → `routes.ts` with
  `Library`, `Control`, `Stage`; the three `*/page.tsx` become plain Actors
  (Stage reads `deck` from Props); `mount.tsx` uses `Router.mount` and keeps
  its own `createRoot` (no Start). `desktop.tsx`, `fake.tsx`: follow.
- **devtools/devtools** (routing only): `src/app/actor.ts`, `home.ts`,
  `kabuki/page.tsx`, `lotel/page.tsx`, `monoverse/page.tsx`, `view.tsx`,
  `start.tsx`: same as slides.
- **apps/hybrid**: `src/pages/*.ts` (13 pages, `pages.ts`, `auth.ts`,
  `self-test/`, `shared/metadata/`) → `routes.ts` + plain Actors; the App's
  `provides`, `account` child, `deepLinks` Worker and `DeepLinked` Update stay
  on the root Actor (root `view` of mount). `placeFor` → `routes.read`.
  `src/client/app.tsx` → `src/app.tsx` with `Start.app`; `views.tsx`,
  `shared/shell.tsx` (`useRouter`, `Router.Link`), `shared/devtools.tsx`;
  `vite.config.ts` → web-platform `app/vite/next`, no `platform`. No
  `static.server.ts`: it is an app. Alchemy site: `assets: 'static'` unless its
  API Worker serves the assets (check `src/infra/`).
- **apps/connect/hub + deploy + cli**: the three computer-page queries
  (`actor-computer-page/logic/{commands,updates}.ts`, `logic/shared/{shape,selectors}.ts`)
  → Replica reads (`Replica.single` under the account/computer Group, see
  `foundation/toolkits/replica-toolkit/usage.md`); `actor-device/logic/{commands.ts,shared/shape.ts}`
  drop `QueryCache`; `start.tsx` drops `QueryStore` and becomes `Start.app`;
  `actor-device/logic/shared/shape.ts` and tests (`offline`, `stories`,
  `prune`) move to the new routing. `services/versions/**` import
  `pwaVersion`, status from `@kestack/kabuki/pwa`. Deploy: `vite.config.ts`
  → `app/vite/next` with the same `pwa` options; `src/worker.ts` serves the
  cloud routes and otherwise `env.ASSETS.fetch(request)` (the Shell for
  navigations), drops `virtual:kabuki-start/worker`; `kabuki-start.d.ts`
  goes; `infra/connect-cloud.ts` keeps `main` and sets `worker-first` only
  where the cloud routes need it. CLI: `src/services/build/real/ui.ts`'s path
  list follows any moved folder.
- **apps/docs**: `src/pages/**` → `src/routes.ts` + plain Actors;
  `src/server/loaders.server.ts` → `src/static.server.ts` with `paths` for
  `Kabuki.Doc`, `StdToolkit.Doc`, `WebPlatform.Example`, `WebPlatform.Doc`,
  `Dune.Doc` (no Static Data needed: content is in the bundle);
  `src/client/app.tsx` → `src/app.tsx`; the AppView's hand-made switch
  becomes the mount tree with `layout`s (the examples and demos that skip the
  Layout get their own node without it); `views/**` that import routing
  (`Router.Link`, `useRouter`) switch imports. Redirects keep. The routing
  articles and the shop demo (`views/kabuki/articles/routing/shop/**`,
  `pages/shared/content/kabuki.ts`) are rewritten for the new API.
  `vite.config.ts` → `app/vite/next` with `site`, and `pwa: { preset: 'content' }`
  as today. Alchemy: `assets: 'static'`.
- **foundation/toolkits/auth-toolkit + apps/auth**: `src/worker/pages/**`
  (`router.ts`, `app.ts`, `home.ts`, `login.ts`, `consent.ts`, `device.ts`,
  `error.ts`, `shown.ts`, `metadata.ts`, `toasts.ts`, `loaders.server.ts`)
  → `routes.ts` + plain Actors; every Loader read (`accounts`, `signIns`,
  `grants`, `consentRequest`, `deviceRequest`, `pagesData`) becomes a JSON
  GET on the auth Worker under one prefix (e.g. `/pages/api/*`), same-origin
  with the session cookie, read by each Actor's Worker or `data`; the
  Loader's redirects (to Login with `return_to`, to an OAuth client) become
  `Router.replace` or `location.assign` in the Actor once the read answers.
  Forms that POST today keep POSTing to the same endpoints. `worker/app.tsx`,
  `views/document.tsx`, `views/shared/frame/unready.tsx`, `worker/vite.ts`
  (the `pages` plugin wraps `start` from next, no statics) and
  `worker/tests/loaders.test.ts` (→ tests of the JSON API),
  `pages/tests/harness.ts` follow. The Worker serves the built Shell for
  page paths and its API for the rest (`run_worker_first` for the API and
  OAuth paths). Check `apps/auth/vite.config.ts` and `alchemy.run.ts`.
- **platform/web-platform**: section 5.1 and 6.9; `build/vite/tests`.
- **foundation/toolkits/std-toolkit**: `QueryResult` (with its Schema
  helper `QueryResult.schema` and `QueryDefect`) moves from
  `kabuki/src/query/result.ts` into `std-toolkit/src/replica/engine/read/`
  and is exported from `@kestack/std-toolkit/replica`; `read.ts` and
  `result.ts` import it locally. replica-toolkit and every app that imported
  it from `@kestack/kabuki/query` import it from there.

## 8. Waves and who owns what

Every export in section 1 and 6.8 exists before wave 1, pointing at a
stub (`export {}`), added by wave 0. Paths an agent owns it may create,
change and delete; everything else it only reads.

**Wave 0** (done): the ADR, this spec, the export stubs.

**Wave 1**, three agents at once:

- **A, query out**: `foundation/kabuki/src/query/**` (delete),
  `foundation/kabuki/docs/query.md` (delete), the `./query` and
  `./query/types` entries of `foundation/kabuki/package.json` (the only
  package.json lines A may touch), `foundation/toolkits/std-toolkit/src/replica/**`,
  `foundation/toolkits/replica-toolkit/**` where it names the query,
  `apps/connect/hub/src/actor-device/**` files that import the query, `apps/connect/hub/src/start.tsx`
  (only its `QueryStore` lines), `apps/docs/src/client/views/kabuki/articles/routing/shop/**`
  and `apps/docs/src/pages/shared/content/kabuki.ts` (only the query
  mentions: keep them building on old routing), `foundation/toolkits/auth-toolkit/src/worker/pages/tests/harness.ts`
  (only its query lines). The old routing (`src/routing/page/query.ts` and
  `src/start/**`) uses the query: A replaces that use with the Router's own
  per-page data load, the smallest change that keeps old routing and start
  building and their tests passing (they are deleted in wave 5; do not
  polish them). A owns `foundation/kabuki/src/routing/**` and
  `foundation/kabuki/src/start/**` for that.
- **B, PWA in**: `foundation/kabuki/src/pwa/**`, `platform/web-platform/src/app/pwa/**`,
  `platform/web-platform/test/pwa/**`, `platform/web-platform/package.json`
  (its `./pwa*` exports), `platform/web-platform/vite.config.ts`,
  `platform/web-platform/src/app/build/vite/vite.ts` and `document/document.tsx`
  (imports only), `apps/connect/deploy/src/worker.ts`,
  `apps/connect/hub/src/services/versions/**` (imports only),
  `apps/connect/cli/src/services/build/real/ui.ts`. A move with today's
  behaviour, plus 5.6 (pages manifest Schema, `Pwa.pages…`, worker
  commands). Precache and `/_data` rule changes are wave 3's.
- **C, routes**: `foundation/kabuki/src/next/routing/route/**`, with tests
  for read, path, base, redirects, splats, data urls, metadata, type tests.

**Wave 2**, one agent:

- **D, Router and mount**: `foundation/kabuki/src/next/routing/**` except
  `route/` (fix bugs in `route/` if found). Tests: moves, Back/Forward keys,
  Fork rewriting the URL, nested move keeping the parent Instance, params
  change making a new child, query change keeping it, Static Data loaded only
  for the changed level, pending and failed data with retry, `navigating`,
  blockers (push and back), scroll save/restore (jsdom), head tags, a
  Snapshot Runtime drawing a past page with its data and no URL change,
  `Story.headless(App, world, { url })`, the type errors of 4.2.

**Wave 3**, one agent:

- **E, Start**: `foundation/kabuki/src/next/start/**`; the precache and
  `/_data` rules in `foundation/kabuki/src/pwa/**` (5.3); in
  `platform/web-platform`: `src/app/build/vite/next.ts`, `src/app/document/next.tsx`,
  `src/app/build/alchemy/site.ts`, the two `next` exports in its
  `package.json`. Test with a fixture app in `src/next/start/tests/fixture/`:
  build it (shell, prerender, pages.json, sitemap, robots, headers, sw.js
  precache list), render a page and hydrate it in jsdom, boot from the Shell,
  dev middleware, the CDN Worker with a fake `caches.default` and `ASSETS`.

**Wave 4**, five agents at once, each only its app's folders (7.2):

- **F1** apps/slides + devtools/devtools
- **F2** apps/hybrid
- **F3** apps/connect/hub, apps/connect/deploy, apps/connect/cli
- **F4** apps/docs
- **F5** foundation/toolkits/auth-toolkit + apps/auth
  Each also runs its app's `vite build` and, where it has one, its Playwright
  or story tests, and checks the app opens in `vite dev` if a browser tool is
  at hand. Any change it needs in `foundation/kabuki/src/next/**` or
  `src/pwa/**` it writes in its report instead (the orchestrator applies it
  between waves), unless it is a one-line bug fix with a test.

**Wave 5**, one agent:

- **G, cleanup**: delete `src/routing`, `src/start`; move `src/next/routing`
  → `src/routing`, `src/next/start` → `src/start`; exports become
  `./routing`, `./routing/types`, `./start`, `./start/types`, `./start/static`,
  `./start/vite`; drop `./start/server`, `./start/client` and every
  `./next/*`; web-platform `app/vite/next` → `app/vite`, `document/next` →
  `document`; rewrite every import (`rg -l "kabuki/next/"`); update
  `fake/play.ts`'s words; rewrite `foundation/kabuki/CONTEXT.md` (sections
  Queries, Routing, Serving), `README.md`, `docs/routing.md`, `docs/start.md`,
  `devtools/kabuki/README.md`, `apps/connect/plan.md` mentions; delete
  this spec and `docs/plan*`; changesets (patch) for every package changed,
  in their version groups; `pnpm lint:monoverse`, `pnpm lint:syncpack`,
  `pnpm lint`, `pnpm test`.

Then a read-only review of the whole branch, and fixes.

## 9. Words (for CONTEXT.md in wave 5)

- **Route**: one typed place in the app, a tagged value per level, as
  before. **Route definition**: what `Route.at` writes.
- **Routes**: what `Router.define` gives: the URL tree.
- **Mount**: `Router.mount`, joining Routes to Actors and Views.
- **Route Actor**: the Actor drawn for a Route; a plain Actor.
- **Outlet**: where a View draws its child Route.
- **Static Data**: a Route level's JSON at a path, made at the build or by
  the CDN Worker, one file per level and path.
- **App Shell**: the Document with `loading` in `#root`: `/_shell.html`.
- **Static page**: a page the build (or the CDN Worker) drew as HTML.
- **Pages manifest**: `/_kabuki/pages.json`.
- **Blocker**: what stops a move until the user says.
- Gone: Page, Place, Loader, Render Mode, Status, Data cache, Stale time,
  Reload, Query, Query cache, Mutation, QueryResult (now std-toolkit's).
