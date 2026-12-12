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

- The server doors, `auth.rpc` and `auth.http`, accept a Browser's cookie
  and a Device's bearer alike. A backend needs no change to serve a Device.
  It only lets the Device's page origins through CORS, as the Auth Worker
  does with `deviceOrigins`.
- `expect-user` guards Browser calls only. A Device names its Account by
  the token it sends.
- A Device token never reaches code the Device did not ship. In Connect, a
  Plugin's page gets none: the Hub makes its calls.
