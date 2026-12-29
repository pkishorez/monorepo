# apps

What ships: each app is a product, deployed or released on its own, built on
`platform/` and `foundation/`.

## What is here

- `docs/`: the site that teaches every kestack package, at docs.kishore.app.
- `hybrid/`: one app on the web and in the iOS, Android and desktop Shells,
  showing what the Shell Plugins do.
- `connect/`: reach your own Computers from anywhere. Read
  [connect/AGENTS.md](connect/AGENTS.md).
- `auth/`: the one Auth Worker every kestack app signs in through.
- `slides/`: a macOS app for presenting in a video call.
- `films/`: short 3D films, played live beside the code that wrote them.

## What belongs here

Code for one product. A package only one app uses lives inside that app,
such as `hybrid/plugins/`. When a second app needs it,
it moves down: to `platform/` if it decides something for the app, to
`foundation/` if not.

## Dependencies

- An app may import `platform/`, `foundation/` and `devtools/`. From
  `devtools/` it takes only `@kestack/devtools-kabuki`: the Kabuki
  DevTools drawer, and `connectRuntime` in a program with no page.
- An app the Workbench can run is described in the repo's
  [workbench.ts](../workbench.ts), and its `AGENTS.md` has a "Try it".
- An app never imports another app. Inside one app, its own packages may
  import each other, as the app's `AGENTS.md` allows.

## Rules

- An app with its own words keeps a `CONTEXT.md`. Use them.
- Every app is private.
- A change to an app's look follows the `web-platform-guidelines` skill.
