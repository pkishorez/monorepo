# The protocols a Computer speaks live in `ke-connect`; Connect Cloud imports them

Every contract a Computer speaks is in `@kestack/connect`: the Heartbeat it
sends (`/heartbeat`), the Computer API it serves (`/computer`), the tunnel's
paths and allowed origins (`/link`), and the plugin kit (`/plugin`). Connect
Cloud imports them, and `ke-connect` imports nothing of Connect Cloud. The
App lives in Connect Cloud's package
([ADR 0010](./0010-the-app-is-a-kabuki-start-app-beside-the-cloud-api.md))
and imports the Computer API, the plugin kit and each Plugin, which import
`ke-connect` too. With the Heartbeat still in Connect Cloud, the two packages
depended on each other, and a clean build compiled `ke-connect` before the
contract it needed. The one test that runs a real `ke-connect` against a
real Connect Cloud moved to the `connect` package, which runs every part
together.

## Considered Options

- **The App in a package of its own**: rejected. It keeps the Heartbeat in
  Connect Cloud but gives three packages to two deploys, which
  [ADR 0006](./0006-two-parts-ke-connect-and-connect-cloud.md) turned down.
- **A package of shared contracts**: rejected. A third name for what is
  only `ke-connect`'s protocols.
