# Start

`@kestack/kabuki/react/start` builds a routed Kabuki app into files: an **App
Shell**, the Document with nothing drawn in it, and a **Static page** for
every place it is told about, each with its Static Data beside it. No server
draws a request. The browser draws everything after the first page. Why is
[ADR 0058](adr/0058-an-app-is-a-shell-and-static-pages-and-its-routes-are-written-apart-from-its-actors.md).

Start never runs a Runtime at the build: a page is a Runtime in
`mode: 'snapshot'` started from its Route and Static Data, drawn, and
dropped. Your Actors run in one place, the browser.

## What an app writes

```
src/
  routes.ts           Router.define: the URL tree
  app.tsx             default-exports Start.app({ routed, layer, … })
  static.server.ts    default-exports Start.static(routes, { … }): the build only, optional
vite.config.ts        plugins: [react(), start({ … })]
```

### The app

```tsx
// src/app.tsx: drawn at the build and in the browser
import { Start } from '@kestack/kabuki/react/start';

export const App = Router.mount(routes, { view: ShellView, routes: { … } });

export default Start.app({
  routed: App,
  name: 'blog',
  layer: LiveUpdatesLive,
  document: Document,
  around: (app) => <Pwa>{app}</Pwa>,
  loading: <Splash />,
  attach: [devtools],
});
```

- `routed`: what `Router.mount` gave.
- `layer`: what the Route Actors Require in the browser, but Navigation,
  the Adapter and StaticData, which Start gives. Leave one out and it is a
  type error here. The build never builds it.
- `name`, `attach`: as `View.app`'s.
- `document`: the HTML around `#root`, `Start.Document` by default.
- `around`: drawn around the app inside `#root`, hydrated with it.
- `loading`: what the App Shell's `#root` shows before the app draws.

`Start.useRuntime()` gives the running app to what `around` draws, such as
a devtool: `null` at the build, while the page hydrates and once the app
stops.

### The Document

```tsx
export const Document = ({ children }: DocumentProps) => (
  <html lang="en">
    <head>
      <Start.Head viewport="width=device-width, initial-scale=1" />
    </head>
    <body>
      {children}
      <Start.Scripts />
    </body>
  </html>
);
```

`children` is where `#root` goes. `Start.Head` draws the charset, the
viewport, the page's Metadata tags, the entry's CSS and preloads, and the
CSS and preloads of every lazy View drawn on the page. `Start.Scripts`
draws the page's Static Data, as `#__kabuki_data__`, then the entry script.
The Document is drawn once per page at the build with
`renderToStaticMarkup`, and never hydrated: only `#root` is, so what
scripts and extensions do to the document cannot fail hydration. Code that
must run before the first paint is written inline in the head.

### The Static Data

```ts
// src/static.server.ts: the build only
import { Start } from '@kestack/kabuki/start/static';

export default Start.static(routes, {
  layer: PostsLive,
  routes: {
    Blog: { data: () => Posts.list() },
    'Blog.Post': {
      paths: () => Posts.slugs(), // [{ slug: 'hello' }, …]
      data: ({ slug }) => Posts.get(slug), // or Start.notFound()
    },
    Settings: { prerender: false },
  },
});
```

- A key is a dotted Route name. Every Route with a `data` Schema needs
  `data`, an Effect handed every param down to it, returning the encoded
  side: a type error otherwise. The build checks what it returns against
  the Schema, and fails naming the Route and path.
- A Route whose path has params, and is drawn, needs `paths`: the build
  fails naming it otherwise.
- `Start.notFound()` from `data`: that page is a 404.
- `layer` is what the Effects Require.
- Drawn: every Route without params, and every path listed; not a Route
  with `prerender: false`, nor any under it. Without `static.server.ts`
  nothing is drawn: the app is its App Shell.

The `.server` in the name keeps it out of the browser's bundle.

### The Vite plugin

```ts
// vite.config.ts
import { start } from '@kestack/kabuki/react/start/vite';

export default defineConfig({
  plugins: [
    react(),
    start({ site: 'https://blog.example', pwa: { name: 'Blog' } }),
  ],
});
```

| Option   | What it is                                                                          |
| -------- | ----------------------------------------------------------------------------------- |
| `app`    | the module that default-exports `Start.app`: `src/app` by default                   |
| `static` | the module that default-exports `Start.static`: `src/static.server`, if it is there |
| `base`   | the path the app is under, as the Routes' `base` says; Vite's `base` follows it     |
| `pwa`    | the PWA's options, or `false` (the default): see [pwa.md](pwa.md)                   |
| `cdn`    | `cloudflare(…)`: pages drawn by the CDN Worker, not the build                       |
| `site`   | where the site lives, for `sitemap.xml`                                             |

On the Web Platform, `app()` from `@kestack/web-platform/app/vite` is
`start()` with React, Tailwind and the PWA, and `document()` from
`@kestack/web-platform/app/document` gives its `document` and `around`.

## Dev

Plain Vite. A GET for a page that is not a file is answered with the App
Shell, drawn from the app entry and passed through Vite's HTML transform;
the browser draws the page. A GET of `/_data/*.json`, with a
`static.server.ts`, runs that Route level's `data` and answers it, 404 on
`Start.notFound()`. Nothing else is drawn on the server.

## The build

`vite build` builds the browser's code, then, in order:

1. **Renderer**: an SSR build of the app and the statics, loaded in Node.
2. **Shell**: `dist/_shell.html`, and `dist/index.html` unless `/` is
   drawn. When `/` is drawn, `dist/404.html` is the not-found page, drawn
   as `notFound` says.
3. **Pages**: every Static page, eight at a time: `dist/<path>.html`
   (`/` is `index.html`) and each `dist/_data/….json`. A page that fails
   fails the build.
4. **Lists**: `dist/_kabuki/pages.json`, the Pages manifest; `sitemap.xml`
   with every indexable page when `site` is given; `robots.txt` unless
   `public/robots.txt` is there.
5. **PWA**, last, with `pwa`: the manifest, `sw.js`, and the build's version.
6. **Headers**: `dist/_headers`: `assets/*` for a year, immutable; `sw.js`,
   the manifest, `_shell.html`, `index.html` and `_kabuki/*` `no-cache`;
   `_data/*` and every `.html` `max-age=0, must-revalidate`. And
   `dist/_redirects`: each of `Router.define`'s `redirect`, a 308 in
   Cloudflare's syntax, `/posts/:slug /blog/:slug 308`. One whose target
   can't be written with placeholders is left to the app. What
   `public/_headers` or `public/_redirects` already says is kept.

```
dist/
  index.html, blog.html, blog/hello.html     the Static pages
  _data/blog.json, _data/blog/hello.json     their Static Data
  _shell.html                                the App Shell
  _kabuki/pages.json                         the Pages manifest
  sitemap.xml, robots.txt, _headers
  assets/                                    hashed code and styles
```

A page is drawn by: reading the path as a Route (a Redirect is a 308);
running each level's `data` at once; loading the lazy Views on its chain;
making a Runtime in `mode: 'snapshot'` at `routed.startAt(path, data)`;
drawing the app with `renderToString` inside the Document.

## In the browser

The entry, `virtual:kabuki/start/client`, reads `#__kabuki_data__`. When
`#root` has a page and the data's path is the URL's, it hydrates it with
that Static Data, so nothing loads twice. Otherwise, the App Shell, or a
host's `index.html` answered for another path, it draws the app fresh at
the URL, loading its Static Data like any move. With a PWA, the Service
Worker registers once the app has drawn.

## Hosting

`dist` is files. A host needs to answer `/blog/hello` with
`blog/hello.html`. A path with no file is answered with the App Shell,
`index.html`, when `/` is not drawn: the app draws it in the browser. When
`/` is drawn, `index.html` is Home, so a path with no file is a 404 with
`404.html`. On the Web Platform, `Site({ assets: 'static' })` deploys `dist`
to Cloudflare with no Worker code, the Shell for any other path;
`Site({ assets: 'pages' })` the same, with `404.html` for any other path. An app with an API Worker serves
it, and hands every other request to `env.ASSETS.fetch(request)`.

### The CDN Worker

A site with more pages than a build should draw sets
`start({ cdn: cloudflare() })` and default-exports
`virtual:kabuki/start/cdn` from its Worker entry. The build lists the pages
in the Pages manifest but writes none. The Worker:

- answers the hashed assets, `sw.js`, the manifest, `_shell.html` and
  `_kabuki/*` from `env.ASSETS`;
- answers a page or a `/_data/*` GET from `caches.default`; on a miss it
  draws the page once and keeps the page, under its canonical path
  (`/u/@k` is kept as `/u/%40k`), and each of its files
  (`s-maxage=31536000`; a 404 for 60 s). A page asked for with a query is
  drawn each time and never kept;
- on a `POST` to `/_kabuki/revalidate` with
  `Authorization: Bearer $KABUKI_REVALIDATE_SECRET` and
  `{ paths, warm? }`, forgets each page and its files in this data center,
  and in every one when `CF_ZONE_ID` and `CF_PURGE_TOKEN` are set; `warm`
  draws them again.

A page holds the Static Data of every level on its way, so purging `/blog`
forgets `/blog` and `/_data/blog.json` but not `/blog/hello`, whose page
still has the old `/blog` data in it. When data a layout shares changes,
list every page under it in `paths`.

It runs first for every path but `/assets/*`:
`Site({ assets: 'worker-first' })`.

## Inside start

```
src/shared/start/
  app/       what Start.app was given, the Document's tags as data, and booting in the browser
  render/    Start.static and Start.notFound; pages.ts draws a page and the Shell; cloudflare.ts the CDN Worker
  vite/      start() and cloudflare(): dev middleware, the build, lazy View ids and the client manifest
  static.ts  @kestack/kabuki/start/static
  types.ts   @kestack/kabuki/start/types

src/renderers/react/start/
  public.ts  @kestack/kabuki/react/start: Start.app, the Document, Start.Head and Start.Scripts; boot
  server.ts  @kestack/kabuki/react/start/server: makeRenderer and serveCdn
  vite.ts    @kestack/kabuki/react/start/vite: start() and cloudflare()
```

Start imports routing, the PWA, `shared/app` and core, and is handed how to
draw: `rendererWith` and `bootWith` take a few functions, which is all a
renderer adds. An app chooses its renderer by what its `vite.config.ts` and
`src/app.tsx` import, never by an option. Nothing imports Start but apps and
the renderers. The Vite half never loads what draws, so it reads `pwa/vite.ts`
and `pwa/build`, and names the renderer's modules by their paths.
