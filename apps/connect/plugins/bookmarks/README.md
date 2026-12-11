# @kestack/connect-plugin-bookmarks

The bookmarks Plugin: links saved on each Computer, with their titles fetched, tags, read or unread, and videos sent on to Video

## Big picture

Save any link, find it again, and send the videos among them to the Video
Plugin. It is laid out as every Plugin is, like
[todos](../todos/README.md): `plugin.ts`, `actions.ts`, `tables.ts`,
`server.ts`, `ui/`, `assets/` and `tests/`, built on
[`@kestack/connect-plugin`](../../plugin/README.md). The words are in
[../../CONTEXT.md](../../CONTEXT.md); why a Plugin is shaped this way is in
[../../docs/adr/](../../docs/adr/), above all 0042 (a Plugin is actions,
tables and a UI).

Its server is a plain Layer over its `bookmarks` table. Saving answers at
once: the link is cleaned (no `#fragment`, no `utm_` and other tracking
parameters), and a link already saved, however it is written, comes back
instead of a second copy. A `Meta` service then reads the page, best effort,
in the background: five seconds and half a megabyte at most, its title,
description, image and icon from `<title>`, Open Graph and `<link
rel=icon>`. It writes them to the row, and `watch` shows them. A page that
fails or tells nothing leaves the link as saved. A link to YouTube, Vimeo or
a `.mp4`, `.webm`, `.mov` or `.m3u8` file is marked as a video.

Its UI is one Kabuki Actor, `Bookmarks`: a bar to paste a link into, then
search and a filter (All, Unread, Videos), then the links of the Computer
picked, newest first. Opening a link marks it read; a menu marks it read or
unread, edits its tags or removes it, and a swipe left removes it. A video
has "Save to Video", which takes the whole window to the Video Plugin's page
on the same stage with `?add=<link>`, through `Plugin.appUrl`. As in todos,
`BookmarksReplica` keeps each Computer's links on this device, so a reload
offline still shows them, read-only, and saving, marking read, tagging and
removing are `Plugin.mutation`s that show at once. One the Computer did not
take says so on its own row, with Try again. Search filters the rows kept here.

## Usage

### Test it

```sh
pnpm -F @kestack/connect-plugin-bookmarks test
```

- `tests/server.test.ts` runs the server with `Plugin.test` and a fake
  `Meta`, through the client its UI uses and the tools agents call, and
  checks which links are videos and how links are cleaned.
- `tests/meta.test.ts` reads pages through a fake `fetch`: Open Graph,
  absolute links, a timeout, the size cap, and failures that give nothing.
- `tests/tables.test.ts` keeps the `bookmarks` table safe to ship against
  its snapshot.
- `ui/actor-bookmarks/tests/` plays every Story on three fake Computers,
  each running the real server in memory, and drives the row actions: a
  save shows at once, a failed one goes back, and a page opened again
  offline shows the links it kept.

### Check it before a Release

```sh
pnpm -F @kestack/connect-plugin-bookmarks check
```

- It type-checks bookmarks, runs its tests, builds `dist/package/`, and
  checks the new `tables.json` against the last build.
- A Release is a GitHub Release tagged `bookmarks@<version>`, the version
  in `package.json`, with `dist/package/` as `bookmarks-<version>.tgz`.
