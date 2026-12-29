# foundation/toolkits

One area of an app each, named `@kestack/<area>-toolkit`. A Toolkit never
knows whether it runs in a browser, a Worker or Node. rpc-, auth- and
std-toolkit are the first principles the Web Platform builds on.

## What is here

- `std-toolkit/`: describe the app's data once, change its shape safely,
  keep it in DynamoDB, SQLite, IndexedDB or memory. Each module has its own
  `CONTEXT.md` under `src/`.
- `rpc-toolkit/`: Effect RPC and HttpApi, with Middleware both sides agree
  on and Transports with a fixed protocol.
- `auth-toolkit/`: the one sign-in service, the Guard both sides of an API
  import, and the Layers a web app or a device signs in with.
- `replica-toolkit/`: a copy of backend data in the browser for Kabuki
  apps, on TanStack DB, kept in OPFS, IndexedDB or memory. Every app keeps
  its copy through this one, defined behind its `replica/` door. Read its
  [AGENTS.md](replica-toolkit/AGENTS.md).
- `ai-toolkit/`: coding agent harnesses (Claude Code, Codex, OpenCode and
  more) as Effect Services, each with a fake.
- `film-toolkit/`: short 3D films written as code, played live and saved as
  a video. It is the exception to the line above: it draws, so it runs in a
  browser only. It is private, and has no version yet.

## Dependencies

- `std-toolkit` uses nothing here.
- `rpc-toolkit` uses `std-toolkit`, and `kabuki` for its `rpc/fake` door.
- `auth-toolkit` uses `rpc-toolkit`, `std-toolkit`, and `kabuki` and
  `replica-toolkit` for the Auth Worker's pages. `replica-toolkit` never
  imports `auth-toolkit`.
- `replica-toolkit` uses `kabuki`, and `std-toolkit` as an optional peer
  (its OPFS SQLite pool and the `std-toolkit` door's ESchemas).
- `ai-toolkit` and `film-toolkit` use nothing here.
- A Toolkit never imports `@kestack/web-platform` or anything above it.

## Rules

- A Toolkit keeps what persists: tables, the sign-in service and its
  database, and the wire contract between client and server. A mistake
  here loses or leaks data, so change it with care. See
  [ADR 0006](../../docs/adr/0006-platforms-may-break-toolkits-keep-what-persists.md).
- A Toolkit is a few doors, one per side that imports it, such as
  auth-toolkit's `worker`, `guard`, `server` and `client`. Parts stay
  exported under a door for the unusual app. See
  [ADR 0005](../../docs/adr/0005-three-toolkits-three-doors.md).
- A stored shape never changes in place. Evolve its ESchema with a new
  version, and keep the table's snapshot test passing.
- The five published Toolkits release in one version with `web-platform`.
- Before changing a Toolkit, read its `CONTEXT.md` and `docs/adr/` where it
  has them. std-toolkit keeps a `CONTEXT.md` per module under `src/`.
