# An app is a Shell and static pages, and its Routes are written apart from its Actors

**Status:** accepted

Supersedes [ADR 0030](0030-a-server-draws-pages-started-from-their-loaders.md), [ADR 0033](0033-start-knows-no-platform.md), [ADR 0035](0035-a-page-is-an-actor-and-its-place-loads-its-data.md), [ADR 0036](0036-scroll-restoration-follows-tanstack-router.md), [ADR 0041](0041-the-loaders-layers-are-made-once-and-per-visitor.md), [ADR 0049](0049-a-static-page-is-drawn-at-the-build-from-the-paths-it-lists.md), [ADR 0050](0050-a-page-is-never-drawn-earlier-than-the-page-above-it.md), [ADR 0054](0054-the-query-cache-queries-and-mutations.md) and [ADR 0055](0055-a-page-loader-is-a-query.md), and the Page half of [ADR 0037](0037-a-page-is-defined-apart-from-its-build-and-the-router-holds-its-data.md). Builds on [ADR 0057](0057-the-instance-is-the-truth-and-the-history-is-a-devtool.md): a page a build draws is a Runtime in `mode: 'snapshot'`.

## Context

Routing, Start and the Query cache were 140 files and about 14,000 lines. A Page was an Actor of its own kind, `Page.define`, whose Build was mutated by its router. A Loader was a server function per Page, a Query in the browser, an RPC between them, three Render Modes ordered against each other, two Layers made per process and per visitor, a 150 ms hold on every move, and a server that drew each request. Every app in the monorepo is either a local-first app, which draws in the browser and reads its data through Replica, or a content site, whose pages are the same for everyone. Neither needs a server to draw a request, and the Query cache duplicates what Replica already keeps, persists and shares between tabs.

## Decision

**An app is an App Shell and, if it has any, static pages.** No server draws a request. The build writes the Shell, the Document with nothing drawn in it, and draws every static page it is told about as HTML, with each page's Static Data beside it as JSON. The browser draws everything after the first page. A site that changes content without a deploy draws a page in a Worker on a CDN miss, keeps it in the CDN, and purges it by path; that is the same drawing the build does, run later.

**Routes are written apart from the Actors.** `Router.define({ … })` is the app's URL tree and nothing else: each Route's path, the Schemas of its params, query and Static Data, its Metadata and the Routes under it. It imports no Actor and no View, so any Actor may import it to move the app.

**Every Actor stays a plain Actor.** A layout or a page is `Actor.define` and `View.make`, as anywhere else. `Router.mount(routes, tree)` joins the two once: for every Route it names the View to draw, how the Actor's Props come from the Route's params, query and Static Data, an error View and a pending element. The tree must name every Route and only those, and a Props function must return what the Actor declares: a missing, extra or mistyped Route is a type error. Mount builds the Router Actor above the root and adds a slot per child Route to each parent's Definition, so a parent's Provides reach the Actors of the Routes under it, a parent stays while only its child Route changes, and a child is made again when its own params change but not when its query does. A View draws its child Route with `<Router.Outlet />`.

**The Router holds the history and the Static Data, and nothing else.** Its Model is its entries, where it is in them, the last move and each Static Data file it has loaded. A move lands at once: there is no hold. A Route whose Static Data has not arrived shows its pending element, and `navigating` is true until it does. Data is loaded per Route, from `/_data/<path>.json`, so a move between two children of one parent loads only the child's. Because all of it is in the Model, a Snapshot draws any past page with its data, and Time Travel never touches the URL.

**The Query cache leaves Kabuki.** Data from outside is read with core's `data` and Replica. `QueryResult` moves to std-toolkit's Replica, its only reader.

**The PWA moves into Kabuki, and precaches the Shell only.** `@kestack/kabuki/pwa` is the headless PWA: config, the Service Worker, registration, status, head tags, install and online. Web Platform keeps only the styled prompts. The Service Worker precaches the Shell and the built assets, answers every navigation with the Shell, and reads `/_data/*` stale-while-revalidate. The build lists every static page it drew in `/_kabuki/pages.json`, so a PWA can cache or drop pages on demand and a purge knows what exists.

## Consequences

- There is no server code in an app's bundle, no per-request Layer, no Loader RPC and no Render Mode. Dev is plain Vite.
- A page cannot be drawn differently per visitor in its first HTML. A signed-in page draws in the browser from its Shell; this is how every app here already works.
- The auth pages become a static app that reads the auth Worker's JSON API.
- Pages that a build drew hydrate only `#root`, never `<html>`: what scripts and extensions do to the document cannot fail hydration.
- A Route's Actor is reusable anywhere, in a Story, a test or another Route, since nothing in it knows the router.
- Old ADRs on Pages, Loaders, Render Modes, the server and the Query cache are kept as history.
