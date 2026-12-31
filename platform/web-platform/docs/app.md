# The app

What `@kestack/web-platform/app/document`, `/app/vite` and `/app/alchemy`
set up for a kestack app, and why.

## The Document

`document()` is the HTML around a Kabuki Start app. Everything the first
paint needs is in the head, in this order:

1. **Font.** Inter preloaded, with a fallback sized to match it, so text
   never moves when Inter arrives. See `ui/foundations/theme/font.tsx`.
2. **Theme.** The Theme's script puts the kept theme on `<html>` before the
   body paints. React is told to expect what it puts there.
3. **Device.** `DEVICE_SCRIPT` marks `<html>` with `data-keyboard` and
   `data-touch`, for the `keyboard:` and `touch:` variants.
4. **Screen.** The viewport, below.
5. **PWA.** The manifest and the Build ID in the head; around the app the
   worker and the Install Prompt, unless `prompts` turns it off. A new
   version is said only where the app asks: `prompts.update` is `off` by
   default, and `prompt` or `reload` opts in. A build made with `app({ pwa: false })` has none of it.

Start's own parts sit where Start wants them: `<Start.Head />` first in the
head, `<Start.Scripts />` last in the body.

## The viewport

- The page is drawn under the notch and the home bar
  (`viewport-fit=cover`); the App Shell pads for them.
- A browser moves the page up for the on-screen keyboard, and an app's shell has the
  page make room: see [touch.md](./touch.md#the-keyboard).
- The page never zooms, as an app does not: no pinch, no double tap, no
  zoom into a focused field.
- iOS Safari zooms on a pinch whatever the viewport says. Its gesture
  events, which only Safari sends, are stopped by a script in the head.

## The Vite plugin

`app()` is every Vite plugin a kestack app needs:

1. **Look.** Tailwind, which the Theme's CSS is written in, and React.
2. **Serve.** Kabuki Start, with the app's own files and platform.
3. **PWA.** Installable, and every page answered with the App Shell, so the
   app opens without the network. `pwa: false` turns it off, and the
   Document then draws none of it.
4. **Server.** The Web Platform is bundled for the server too: its
   components are ESM with CSS-only side effects. `debug` takes its browser
   build, as workerd throws on its Node one.
5. **No fake.** A build that carries a fake fails; fake mode runs only under
   `vite dev`. See below.
6. **Source.** Under `vite dev`, every workspace package is read from its
   `src` through the `@kestack/source` export condition, so nothing is built
   first. A build reads their `dist`. A package from npm ships its `src`
   too, so an app outside this monorepo reads its source in dev the same
   way ([ADR 0026](../../../docs/adr/0026-a-published-package-ships-its-source-with-maps.md)).
7. **DevTools.** Under `vite dev`, one socket is piped to the DevTools
   Server. See below.

An app that wires its own plugins still has `start()` and `pwa()`.

The plugins are collected as `unknown` and cast at the end: each package
may type its plugins with its own copy of Vite's types, and those do not
match by type.

### Reading source under `vite dev`

Vite concatenates a hook's `resolve.conditions` with the ones already set,
and fills in its defaults only for an environment that set none. So the
plugin adds `@kestack/source` alone when conditions are set, and with
Vite's defaults when none are. Each package's own `exports` order then
decides which condition wins, and `@kestack/source` comes first in every
one of them.

### The DevTools socket

A Kabuki Session dials DevTools at `/__devtools/kabuki/connect` on the
site's own origin, so the same tunnel that reaches the site reaches
DevTools too. That one route is piped to the DevTools Server as it is,
under the server's own path, with the server's Host. Nothing else of
DevTools is reachable there: its API reads files and runs things, and a
tunnel is public. `devtools: false` turns the route off.

The route takes only a page of its own site: a browser lets any site open
a WebSocket to any other, so an upgrade whose `Origin` names another host,
or that has no `Origin`, is refused with 403, and so is one whose host Vite
would not serve (`server.allowedHosts`, besides `localhost` and an IP),
which keeps out a site that points its own name at this computer. A tunnel
keeps the page's Host for this, as Vite asks of it anyway; one that
rewrites the Host to `localhost` is refused. The route dials DevTools
without the page's `Origin`, so DevTools takes it as a process on this
computer, with no `--origin` to set for a tunnel.

The upgrade is kept from every other upgrade listener. The app's own
Worker answers every upgrade too, and would write its 404 page into the
socket.

The route works under `vite dev` only, not `vite preview`.

## No fake

There are two modes only: real, and fake, where an app runs whole in a
browser tab over its Fakes. Every fake module carries `FAKE_MARK` in its
code (a Fake's warning, a log line, the bubble's tag), so a bundle that
brought one in says so. `noFake` fails a production build that does,
whatever brought it in. It has no option to turn it off.

The modules that carry the mark today: auth-toolkit's Sign-in fake,
Connect's `/fake` and `/browser`, and devtools-kabuki's `/fake`.

## Deploying with alchemy

- **Stages.** A deploy's Stage is `prod`, `staging`, `demo`, a pull
  request's `prN`, or anyone's own on their machine. Only the first four
  reach the world, and only when the deploy says so on purpose, as CI does
  with `ALLOW_DEPLOY=true`.
- **A domain for testing.** With `zone: 'example.com'` and
  `testZone: 'example.dev'`, `prod` is `code.example.com`, `staging` is
  `code.example.dev` and a pull request is `pr12-code.example.dev`. A cookie
  set for all of `example.com` then never reaches a preview.
- **The site.** `Site` is a Kabuki Start app as a Cloudflare Website: one
  Worker in front of the built assets, whose entry Start's Vite plugin
  gives. It serves on its own domain on a deployed Stage, and on Portless's
  port under `alchemy dev`. If that port is taken it fails, rather than
  serve beside it. Changing its `id` replaces the Worker.
- **A backend Worker** is bundled the way `Site` bundles the site through
  Vite. Under `alchemy dev` it reads every workspace package's source
  through `@kestack/source`, so nothing is built first; rolldown adds
  `import` or `require` itself, so neither is listed. Anywhere else it
  reads their `dist`, and fails if it carries a fake.
- **State.** A deployed Stage keeps its record in Cloudflare's state store,
  so CI and anyone deploying it share one; anyone's own Stage keeps it on
  disk in `.alchemy/state`. It is opt-in. What it needs is left untyped for
  the Stack to give: pnpm may install the app's alchemy apart from this
  package's, with other peers, and the two do not match by type.
