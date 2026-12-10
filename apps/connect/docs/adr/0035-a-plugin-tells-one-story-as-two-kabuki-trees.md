# A Plugin tells one story, as two Kabuki trees over the services it needs

> **Status:** partly replaced by [ADR 0042](./0042-a-plugin-is-tables-actions-and-a-ui.md). A Plugin is tables, actions and a UI; a big Plugin keeps its Kabuki tree inside its server's layer.

[ADR 0034](./0034-a-plugin-is-a-contract-a-kabuki-server-and-a-kabuki-tree.md)
gave every Plugin one shape, but its server was still a flat list of
services that called one another, and a reader learned what the Plugin does
only by reading all of them. A Plugin is verifiable when its story can be
told from its folders: what it does, as a tree of nouns; what it needs from
outside, as a short list of services; and the few places a part reaches
past its parent.

So both halves of a Plugin are Kabuki trees, and they use the same nouns.

```
icon.svg
src/
  contract/          the Contract: name, title, about, API, MCP tools, and what both halves read (the ./api door)
  server/
    index.ts           Plugin.server on the real services
    serve.ts           the server on any services: runs the tree, each RPC and tool one line onto a root Operation
    fake.ts            the ./fake door: the same server on the fakes
    actor-<root>/      the server's tree
    db/                its Std Tables
    services/<name>/   the outside world: contract/, real/, fake/
    tests/
  ui/
    page.tsx
    actor-<root>/      the page's tree, with the server's nouns
```

A Plugin with no services of its own, as todos, has no `serve.ts` or
`fake.ts`: `index.ts` runs its tree over the host's table.

## The host

Everything outside a Plugin is its host, Connect, and each half has one:

- **`ConnectServerHost`** (was `PluginHost`) gives the server its tables,
  its Status Line, the Directory and its assets, read through `Plugin.*`.
- **`ConnectUiHost`** (was `Host`, and `PluginLinks` for a page) gives the
  page the App's state, `toast`, `confirm`, `copy`, `open`, and this
  Plugin's own Instances, a link to one and its Status page. A page reaches
  no other Plugin: the Account-wide `PluginLinks` stays between the App and
  the kit. A Local Plugin's page, opened on one Instance, still reaches it
  through `PluginUi.api`.

## The server's tree

1. **The root's Operations are the Contract.** `serve` starts the tree with
   `Runtime.scoped` and maps each RPC and MCP tool to one Operation of the
   root, `Plugin.answer(runtime.root.operations.<name>(args))`, with no
   logic between. `Plugin.answer` turns the Runtime's `Stopped`, which no
   Contract names, into a defect. An Operation cannot reach a Child, so
   work flows by data: an Operation writes what is asked to the table and
   the root's data, and the Actors below follow that data, as video's
   Studio makes a Video for each queued one. Operations written outside
   `build` are typed `satisfies OperationsOf<typeof Shape>`.
2. **The root opens its table first.** It starts in Opening, reads the
   table, and is Open, or Failed with why when the table cannot be read;
   every Operation waits for Open and fails with that reason when Failed,
   and the server stops with `Plugin.cannotRun(why)`. An Actor requires the
   table by its own key, `StdTableService(table.logicalName)`.
3. **Services are the outside world only**: a program, a network API, a
   disk, a model. Each is `services/<name>/` with `contract/`, `real/` and
   `fake/`, given once in the server's Layer. An Actor that uses one lists
   it in its `requires`, so it bubbles up to that Layer. The table is the
   host's.
4. **What a node holds and hands down is a Capability** of that Actor, in
   its `capabilities/<name>/`, built from its `self` over services. A
   Capability is real logic and is never faked. A child may use an
   ancestor's Capability; siblings never talk to each other.
5. **A gate is a State.** Children that need something ready exist only in
   that State's block, so nothing below can run before it.
6. **A list of things that each run** (videos, chats, sessions) is one
   Child per key, written with `each`.
7. **A service that may be missing says so itself.** It answers whether it
   is ready and, if not, what the person should do; a Setup Actor asks each
   one. There is no catch-all service that checks the others.
8. **Fakes have knobs.** A fake a scenario changes midway is a `Fake.make`
   from `@kestack/kabuki/fake`, its knobs its controls. A fake with nothing
   to turn stays a plain Layer. A disk or a table is swapped for one in
   memory, never faked.
9. **The table is the truth.** A tree started after a restart reads what it
   holds from the table, and starts again what was running.

## The page's tree

1. It uses the server's nouns wherever it shows the same thing.
2. Its root gives the Replicas, the saved copy of each Instance, and the
   device's own choices, as Capabilities it Provides; `PluginUi.tree` no
   longer takes them.
3. Its tests mount it over the real server, run in the tab on its fakes,
   with `mount` and `inTab`.

## Considered Options

- **Setup provides each service as a Capability, once ready**: rejected. It
  ties a service's implementation to the tree, and a Capability given
  deep in the tree can only be faked through the service beneath it. A
  gate by State gives the same guarantee.
- **A hand-written fake of the whole server**: rejected. The real tree on
  fake services is the fake, and it cannot drift from the real one.
- **A store as a sibling the others call**: rejected. Data that several
  nodes read and write lives in the lowest Actor above them all, as a
  Capability.

## Consequences

- `PluginHost` is `ConnectServerHost`, `Host` is `ConnectUiHost`, and a
  page's `PluginLinks` is `ConnectUiHost`. `PluginUi.tree` and `mount` take
  no `replicas`.
- `src/plugin.ts` is `src/contract/index.ts`; the `./api` door and the two
  monoverse exceptions point at it.
- A server's tests that played `ke-connect` use `@kestack/connect-plugin/testing/node`.
- `@kestack/connect-plugin` adds `Plugin.answer`, `@kestack/kabuki/types`
  adds `OperationsOf`, and `@kestack/std-toolkit/db` exports
  `StdTableService` as a value, so a tree requires its table by its key.
