# The App is a Kabuki Start app on the Web Platform, beside the Cloud API

The App is a Kabuki Start app on the Web Platform: its Gate and Account
Switcher, its PWA, and fake mode. It stays one Worker with the Cloud API
([ADR 0006](./0006-two-parts-ke-connect-and-connect-cloud.md)). The Worker's
own `main` sends `/rpc/*` to the Cloud API and everything else to
`virtual:kabuki-start/worker`. Each Plugin UI is a Kabuki Page in the App.

## Considered Options

- **A plain Vite single-page app in the Worker's assets**: rejected. It would
  give up the sign-in, offline and fake mode that the Web Platform already
  gives every kestack app, and Plugin UIs would have no Router to sit in.

## Consequences

- Kabuki Start lists a custom `main` re-exporting its Worker as not yet
  tested. The App is the first to depend on it.
