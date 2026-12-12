# The story of the Web Platform

The Web Platform has one job: an app on Kabuki Start writes only its pages.
Everything around them comes from here: how they look, the page they sit
in, how they install and update, how they reach the device, and how they
are built and deployed.

## The parts

```text
ui                   how every screen looks
  foundations        colors, type, sizes, motion and layers, and the theme a page shows
  components         one piece each: a button, a menu, a dialog
  blocks             a whole interaction made of components: a sidebar, a chat, a gallery
app                  the page around the UI, and how it ships
  document           the HTML around a Start app: the font, the theme, the PWA's head
  pwa                the app installable, opening offline, updated in place
    page             the page's side: its head, its update status, install and the extras
    worker           the service worker
    vite             builds the worker and the manifest
  build              the one Vite plugin an app lists, the deploy, and the guard against fakes
native               what the device does that a page cannot
  plugins            what a plugin package builds on: where the page runs, and each plugin's halves
  shell              the installed shell around the page, and when it is too old
```

Each of `components` and `blocks` is a catalogue, one folder per piece,
listed in [src/ui/README.md](../src/ui/README.md). `foundations` is one
folder per kind of decision, each in
[decisions.md](../src/ui/foundations/decisions.md).

## How they work together

`ui` is at the bottom: it draws the same on every device and imports
nothing from `app` or `native`. Inside it, components draw with the
foundations, and blocks put components together, never the other way.

`app` puts the UI in a page. The Document preloads the font and sets the
theme before the first paint, then adds the PWA's head. The PWA's prompts
are drawn with the UI's Drawer and Toast. `app/build` lists the PWA's Vite
plugin beside Tailwind, React and Start.

`native` answers the page. The PWA's worker build asks it which plugin
halves to bundle; the shell asks the plugins where the page runs. It never
imports `app`.

## The doors

A part uses only what is below it. A few parts are used from beside, so each is a door, named in
[monoverse.json](../monoverse.json). There are no exceptions.

In `src/ui`:

- **ui/foundations**: every part of the package draws with them.
- **ui/components/\***: blocks and the PWA's prompts are made of components.
- **blocks/\***: a block may hold another, as Markdown holds Code.

In the rest of `src`:

- **native/\***: the shell uses the plugins, and the PWA's worker build
  their halves.
- **app/\*/\***: the Document draws the PWA's head, the app's Vite plugin
  lists the PWA's, and the parts of the PWA and of the build use each
  other: the page, the worker and the build share one config.

Restrictions keep the order: `ui` never imports `app` or `native`, and
`native` never imports `app`.
