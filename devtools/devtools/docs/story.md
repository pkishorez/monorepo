# The story of DevTools

DevTools has one job: give everything local development makes one place to
be seen. `devtools` starts one server on this machine. It serves one browser
app, and each Tool in it shows one thing: what a program said (Lotel), how a
repository's folders use each other (Monoverse), and a running Kabuki app
(Kabuki).

## The parts

```text
cli                    the `devtools` command
  tools.ts             puts every Tool's server together
  serve                one HTTP server on loopback: the app's page, the Tools, MCP
app                    the browser app: a header, a home page, and a page per Tool
  lotel                traces and logs a program sent over OTLP
  monoverse            a repository as its folder tree, with its imports and rules
  kabuki               the running Kabuki apps, and the Inspector on one
```

Each Tool holds its whole slice, in the shape every Kabuki feature has:

```text
page.tsx               its page: maps the URL to its root Actor
actor-<tool>           its root Actor, and the Children it places
services               what its Actors ask the outside for: a contract, its real/, and often a fake/
server                 its server half: the RPC groups, MCP tools and routes it answers
```

## How they work together

`devtools` reads its flags and hands `serve` the port, the database and the
Tools. `tools.ts` is the one file that knows every Tool's server: it merges
them, and lists their endpoints for the home page. `serve` adds what every
server needs, the app's page, the MCP endpoint Lotel's and Kabuki's tools register on,
and the check that a request names this machine's own host, and listens. In
development, `scripts/dev.mts` hands the same Tools to `serve`, with Vite in
front for the page.

In the browser, `start.tsx` builds the app's Layer from each Tool's
`services/*/real/` and draws the root: a Router with one page per Tool. A Tool
reaches its own server only through its RPC contracts, over HTTP or a
WebSocket. No Tool imports another.

- **Lotel** stores the spans and logs a program sends to `/v1/traces` and
  `/v1/logs` in SQLite, and shows them as a feed and as one trace at a time.
  An agent reads the same store through the `lotel_*` MCP tools. Its words are
  in [lotel.md](./lotel.md).
- **Monoverse** keeps a list of Projects, folders the user added. For one at a
  branch it reads the workspace, its packages and their imports from disk or
  from git, and checks them with [@kestack/monoverse](../../monoverse/README.md),
  the same checks `monoverse lint` runs. Projects saved by the Laymos Tool,
  which Monoverse replaced, are still read. Its words are in
  [monoverse.md](./monoverse.md).
- **Kabuki** is a thin page over
  [@kestack/devtools-kabuki](../../devtools-kabuki/README.md): its server keeps
  the Kabuki Sessions connected now, and its page lists them and opens the
  Inspector on one. An agent drives them through the `kabuki_*` MCP tools.

What the code cannot say for itself, such as limits set by Vite, git or the
browser, is in [implementation-notes.md](./implementation-notes.md). Why the
app is one Kabuki tree is
[ADR 0013](./adr/0013-the-app-is-one-kabuki-tree-of-composable-tools.md).

## The doors

A part uses only the parts below it. The doors are the ones the Kabuki
preset opens: each Actor's `logic/shared`, `view/shared` and
`children/shared`, and each `contract/` of a service, an RPC group, an MCP
toolkit or an HTTP group. `monoverse.json` names no other door and no
exception: the command imports each Tool's `server/index.ts` from
`cli/tools.ts`, which sits in the package's own top, above both.

## Where a change goes

| A change like this                              | goes here                                                                    |
| ----------------------------------------------- | ---------------------------------------------------------------------------- |
| A new flag on `devtools`                        | `cli/main.ts`                                                                |
| A fourth Tool                                   | a folder in `app/`, its page in `app/actor.ts`, its server in `cli/tools.ts` |
| Who may call the server                         | `cli/serve`                                                                  |
| Lotel keeps traces longer                       | `app/lotel/server/services/telemetry-store`                                  |
| A new MCP tool over telemetry                   | `app/lotel/server/mcp/telemetry`                                             |
| Monoverse reads a new kind of workspace         | `app/monoverse/server/rpc/project`                                           |
| Monoverse shows a new lens on the tree          | `app/monoverse/actor-monoverse`                                              |
| The Kabuki page lists Kabuki Sessions otherwise | `app/kabuki/actor-kabuki`                                                    |
