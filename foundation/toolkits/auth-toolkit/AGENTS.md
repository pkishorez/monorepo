# auth-toolkit

The one sign-in service, the Guard both sides of an API import, and the
Layers a program signs in with. Its words are in [CONTEXT.md](CONTEXT.md);
its decisions in [docs/adr/](docs/adr/).

## Which Caller Kind a program is

Pick by where the program's pages come from, not by the device it runs on.

- **Web pages served from the Shared Cookie Domain** are a **Browser**:
  `client/browser`. The cookie is the only credential, and page code never
  holds a token ([ADR 0019](docs/adr/0019-browser-callers-are-same-site-and-never-hold-tokens.md)).
- **Every other First-Party program is a Device**: `client/device`. That
  is a CLI, a desktop app, and a mobile app that serves its own pages from
  files it installed, such as at `capacitor://localhost`. A cookie cannot
  reach those pages, so the Device keeps its own Sign-in token in a Sign-in
  Store. A CLI signs in by Device Login; a native app through the Sign-in
  Sheet, `device({ sheet })`
  ([ADR 0026](docs/adr/0026-a-native-app-that-serves-its-own-pages-is-a-device.md)).
- **Someone else's program** is **OAuth**. The toolkit ships nothing for
  its side.

Never add a fourth way to sign in for one app. A new kind of program fits
one of these three, or the change is a new ADR here.

## Rules

- Every call has a label, `Authz.public`, `Authz.ownApps` or
  `Authz.thirdParty(permission)`, and every API one `Guard.make` that lists its
  callers. `serve` checks both and answers CORS; a backend never writes its
  own. Who may call what is in [docs/access.md](docs/access.md).
- A new CLI or native app goes in the Auth Worker's `apps`, and its id in
  `callers.apps` of each API it calls. An id never changes: it is kept on
  people's Sign-ins.
- Build on what Better Auth does. What we add beside it, each with a test, is
  the notes, asking for consent every time, and reading an API's permissions.
- `expect-user` guards Browser calls only. A Device names its Account by
  the token it sends.
- A Device token never reaches code the Device did not ship. In Connect, a
  Plugin's page gets none: the Hub makes its calls.
