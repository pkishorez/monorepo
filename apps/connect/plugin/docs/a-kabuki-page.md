# A page that is a Kabuki tree

How a Plugin's page runs its own Kabuki tree inside the App. Every Plugin's
page is one: official ones, as todos, bot, video and code, drawn on every
Instance of the Account, and Local ones, as notes, board and habits, drawn
on the one Instance they are opened on, in a Sandbox. The reference is todos:
`apps/connect/plugins/todos/src/ui/`.

## How it is made

The page's `ui.mjs` runs its own Kabuki Runtime under the App's PluginHost:
`PluginUi.tree` makes a root above the Plugin's root page, runs it once for
both `Page` and `Nested`, and routes it by the path inside the Plugin. The
Plugin's root page gives its Replicas itself, as Capabilities it Provides
on the Account's `Store`. The App's URL is `/plugins/<name>?at=<path inside the
Plugin>`; the Plugin sees only `<path inside the Plugin>`, and its root
page is at `/`.

```tsx
import { PluginUi } from '@kestack/connect-plugin/ui';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import {
  Todos,
  TodosNestedView,
  TodosShape,
  TodosView,
} from './actor-todos/index.ts';

export default PluginUi.define(
  TodosPlugin,
  PluginUi.tree(TodosPlugin, {
    page: TodosShape,
    live: Todos,
    View: TodosView,
    Nested: TodosNestedView,
  }),
);

// src/ui/actor-todos/actor.tsx: the root Provides its Replica
export const Todos = TodosShape.build({
  provides: {
    capabilities: [TodosReplica],
    layer: () => Replicas.layer([TodosReplica]),
  },
});
```

- `PluginUi.route(<Contract>, page)` builds the Plugin's Routes, and
  `Router.Link`, `Router.push` and `Router.replace` move between its pages.
- The Plugin's `package.json` points `./ui` at `src/ui/page.tsx`, which
  `connect-plugin build` and fake mode both read.
- The App holds its title and icon, in
  `apps/connect/cloud/src/app/logic/shared/plugins.ts` and
  `view/shared/plugin-icon.tsx`, and fake mode lists its page in
  `apps/connect/cloud/src/fake.ts`; `pnpm -F connect-dev lint` fails until
  it does.

## On one Instance

A Local Plugin's page is opened on one Instance, in a Sandbox or, trusted,
in the App's own page. Its tree has no Account `Store`, and its
`ConnectUiHost` lists no Instances (one empty, offline list); it has
`InstanceApi` instead, and `PluginUi.api(<Contract>)` is the typed client of
that Instance, for its Commands and Workers. The rest of `ConnectUiHost` and
the router are the same as on every Instance. In a test, `mount` takes no `computers`
and `layer: instanceApi(<Contract>, protocol)`, the protocol from `inTab`.

## Tests

`mount` from `@kestack/connect-plugin/testing` takes
`{ name, page, live }` and runs the root page under a router of its own,
over a fake `ConnectUiHost`: `computers` and `setComputers` are its
Instances, `protocol` a link to one, `confirm` its answer, `moved` what the
page asked of the App, and `host` replaces any of its fields. A view test draws the real page, as the App does:
`<HostProvider page={page} wires={wires}>` around `page.Page` and
`page.Nested`, with `wires.host` an in-process `SandboxApi` whose `Watch`
follows a `SubscriptionRef` of the path and whose `Navigate` sets it,
`wires.api` `null`, and `wires.account` a Layer of `PluginLinks` and a
`MemoryStore`, as the App hands them; the kit binds `PluginLinks` to this
Plugin and gives the tree only `ConnectUiHost` and the `Store`. See `plugins/todos/src/ui/actor-todos/tests/view.test.tsx`.

## Building and releasing

`pnpm -F @kestack/connect-plugin-<name> build` writes `ui.mjs`, `ui.css`
and `ui.html`. It warns of each `@kestack/`, `react` or `effect` module it
bundled because it is not in `SHARED_MODULES`: add such a module to
`SHARED_MODULES` (and to the App's map in
`cloud/src/services/plugins/real/shared.ts`, which the types require)
rather than ship a second copy. A module added there whose entry file has
code of its own, not only re-exports, is imported plainly there, never with
`?connect-shared` ([cloud/docs/shared-modules.md](../../cloud/docs/shared-modules.md)).

`ui.css` holds the Tailwind classes found in `src/`, but not in `src/server/`
or in tests, which are never drawn. It loads after the App's stylesheet, so
a class it carries by mistake wins: a test that looked up `.prose` once put
Tailwind Typography's light-mode colors in the bot's `ui.css`, and its
Markdown went dark on dark.

`pnpm -F connect-dev release:plugin <name> "<what changed>"`, then
`pnpm -F connect-dev lint`. Cut the Release last: any change to the kit
changes `ui.html`, and so the Package's hash.

## What the page gets, and what it does not

- Through `PluginUi.tree`, the tree's Layer has `ConnectUiHost` (the App's
  state, `toast`, `confirm`, `copy`, `open`, and every Computer with this
  Plugin's Instances, a link to each, the Status Page), the Account's
  `Store`, and the router. So `PluginUi.instances`, `readInstances`, `rpc`,
  `gate` and `status` work, on this Plugin's Instances only: the
  Account-wide `PluginLinks` stays between the App and the kit.
  Anything else the App has is not there; ask for it to be added to the
  host rather than reaching for the App.
- The page does not show in the App's Kabuki DevTools: it is its own
  Runtime.
- A link's `href` is the path inside the Plugin, so opening one in a new
  tab does not land on the Plugin. A plain click goes through the router.
- The App's own router writes the document title for `/plugins/<name>`; a
  title the Plugin's pages set in `metadata` is written too and wins.
