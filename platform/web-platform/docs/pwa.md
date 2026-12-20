# The PWA

The PWA's engine, its Service Worker, status, head tags, install and online
state, is Kabuki's, at `@kestack/kabuki/pwa`: why it works the way it does is
in [Kabuki's docs/pwa.md](../../../foundation/kabuki/docs/pwa.md). The Web
Platform keeps what is drawn: `Pwa` and its prompts, at
`@kestack/web-platform/pwa`, and `app()` turns the PWA on for every app. The
decisions from when the engine was built here are in [docs/adr/](./adr/).

## Prompts

- An app opts in to being told of a new version: `prompts.update` is
  `off` by default, so an app that shows updates on its own screen, over
  `Updates`, gets no second notice. `prompt` asks in a toast; `reload`
  takes it at once.
- `prompts: { update: 'reload' }` takes each build once per tab session. A
  page that comes back still on the build it updated from keeps running, so
  an update that does not take never reloads the page again and again.
- On a wide screen the Install Prompt is not modal: an invitation nobody
  asked for must not take focus from the page. On a narrow one it is a
  Drawer, and it is dismissed once it has slid away.
- The Install Prompt puts its primary action last, at a thumb's size on
  touch.
- iOS's startup images put the app in a legacy mode where the status bar
  ignores a change of `theme-color` in place, so the Status Bar Surface
  tints it instead.

## The New build fake

`pwa/fake` answers std-toolkit's `OnOutdated` with no service worker:

1. Asked once per page load; asked again, it does nothing more.
2. It waits for a newer build to be out, as the PWA waits for one to
   download.
3. Then the page is the newest build, so nothing newer is out. A notice says
   so, and after `RELOAD_AFTER` the page reloads.

It logs `kestack-fake`, the mark every fake carries, so a production build
that brings it in fails.
