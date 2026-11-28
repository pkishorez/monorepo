# Two parts: `ke-connect` and Connect Cloud, the App and the Cloud API in one Worker

Connect ships as two things, and each has one name and one folder:
`ke-connect` (`ke-connect/`, the `@kestack/connect` package, installed from npm
on each Computer) and Connect Cloud (`cloud/`, the `@kestack/connect-cloud`
package, one Cloudflare Worker at `connect.kishore.app`). The App and the
Cloud API are not separate parts. They are the two halves of Connect Cloud,
`src/app/` and `src/server/`: the Worker serves the App's pages, and the
Cloud API at `/rpc` on the same origin. They were already deployed together
([ADR 0001](./0001-in-house-plugins-built-into-the-connect-app.md): the App
and the Catalog ship as one), so one name per thing shipped leaves nothing to
keep in sync.

## Considered Options

- **Three parts, the Connect App beside Connect Cloud**: rejected. It gives
  three names to two deploys, and a reader has to learn which two go
  together.
- **Two packages, `app/` and `cloud/`, deployed as one site**: rejected. It
  needs a step to join two builds onto one origin and still ships as one.
- **The Cloud API on its own domain** (`api-connect.kishore.app`): rejected.
  On one origin the App calls `/rpc` with no cross-origin checks. Root ADR
  0012 left this move as its follow-up.

## Consequences

- ~~`ke-connect` imports only Connect Cloud's contract doors~~: reversed by
  [ADR 0017](./0017-the-protocols-a-computer-speaks-live-in-ke-connect.md).
  Connect Cloud imports `ke-connect`'s, and `ke-connect` imports nothing of
  Connect Cloud.
- The folder `connect/` is renamed `ke-connect/`. Package names, the
  `Connect` stack and its `connect-cloud-<stage>` and
  `connect-releases-<stage>` resources stay as they are.
- Code may still say `Connection` (`connectionsTable`, `ConnectionTaken`,
  `ConnectionRemoved`) where the name is persisted or on the wire. The
  glossary says Computer.
