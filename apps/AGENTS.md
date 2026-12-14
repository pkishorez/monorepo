# apps

What ships: each app is a product, deployed or released on its own, built on
`platform/` and `foundation/`.

## What is here

- `docs/`: the site that teaches every kestack package, at docs.kishore.app.
- `hybrid/`: one app on the web and in the iOS, Android and desktop Shells,
  showing what the Shell Plugins do.
- `connect/`: reach your own Computers from anywhere. Its contracts, CLI,
  Cloud, Hub, deploy, phone Shell, Plugin kit and Plugins, one package each.
  Read [connect/AGENTS.md](connect/AGENTS.md).
- `auth/`: the one Auth Worker every kestack app signs in through.
- `slides/`: a macOS app for presenting in a video call.

## What belongs here

Code for one product. A package only one app uses lives inside that app,
such as `hybrid/plugins/` or `connect/plugins/`. When a second app needs it,
it moves down: to `platform/` if it decides something for the app, to
`foundation/` if not.

## Dependencies

- An app may import `platform/`, `foundation/` and `devtools/`. From
  `devtools/` it takes only the Kabuki Inspector, `@kestack/devtools-kabuki`.
- An app never imports another app. Inside one app, its own packages may
  import each other, as the app's `AGENTS.md` allows.

## Rules

- An app with its own words keeps a `CONTEXT.md`. Use them.
- Every app is private, except Connect's two published packages:
  `@kestack/connect` and `@kestack/connect-plugin`, which bundle the private
  Connect packages they use.
- A change to an app's look follows the `web-platform-guidelines` skill.
