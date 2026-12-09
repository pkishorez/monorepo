# A page that is a Kabuki tree

How a Plugin's page runs its own Kabuki tree on its own origin. Every
Plugin's page is one: official ones, as todos, drawn on every Instance of
the Account, and Local ones, drawn on the one Instance they are opened on.
The reference is todos: `apps/connect/plugins/todos/src/ui/`.

## How it is made

A page lives at `[<stage>-]<plugin>[--<computer tag>]-plugin.<zone>`. Its
Connect serves the shell there, through the shared Worker on
`*-plugin.<zone>`; the shell calls `bootPage` from
`@kestack/connect-plugin/page-runtime`, which asks Connect's Reach API who
is signed in, where the page's code is and which Computers it may reach,
then loads `ui.mjs` and `ui.css`. `PluginUi.tree` makes a root above the
Plugin's root page and routes it by the page's own URL: its root page is
at `/`. The Plugin's root page gives its Replicas itself, as Capabilities
it Provides on the page's `Store`.

```tsx
import { PluginUi } from '@kestack/connect-plugin/ui';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import { Todos, TodosShape, TodosView } from './actor-todos/index.ts';

export default PluginUi.define(
  TodosPlugin,
  PluginUi.tree(TodosPlugin, {
    page: TodosShape,
    live: Todos,
    View: TodosView,
  }),
);

// src/ui/actor-todos/actor.tsx: the root Provides its Replica
export const Todos = TodosShape.build({
  data: { instances: PluginUi.readInstances(TodosPlugin) },
  provides: {
    capabilities: [TodosReplica],
    layer: () => Replicas.layer([TodosReplica]),
  },
  children: {
    list: Actor.child(TodoList, {
      props: ({ data }) => ({ instances: data.instances.value }),
    }),
  },
});
```

- `PluginUi.route(<Contract>, page)` builds the Plugin's Routes, and
  `Router.Link`, `Router.push` and `Router.replace` move between its pages.
- The Plugin's `package.json` points `./ui` at `src/ui/page.tsx`, which
  `connect-plugin build` and `connect-plugin dev` both read.
- Its title is in its Contract; the shell and the page's manifest read it
  from the Catalog, or from Reach.
- What else the page may reach is its Contract's `uses`: `[]`, the
  default, is its own Instances only.

## On one Instance

A Local Plugin's page is opened on one Instance. Its `ConnectUiHost` lists
no Instances (one empty, offline list); it has `InstanceApi` instead, and
`PluginUi.api(<Contract>)` is the typed client of that Instance, for its
Commands and Workers. The rest of `ConnectUiHost` and the router are the
same as on every Instance. In a test, `mount` takes no `computers` and
`layer: instanceApi(<Contract>, protocol)`, the protocol from `inTab`.

## Tests

`mount` from `@kestack/connect-plugin/testing` takes `{ name, page, live }`
and runs the root page under a router of its own, over a fake
`ConnectUiHost`: `computers` and `setComputers` are its Instances,
`protocol` a link to one, `confirm` its answer, `moved` what the page asked
of its host, and `host` replaces any of its fields. See
`plugins/todos/src/ui/actor-todos/tests/actor.test.ts`. A test of the page
as it runs draws `PageApp` over a `PageSource` of its own, as
`plugin/src/kit/tests/page.test.tsx` does.

## Building and releasing

`pnpm -F @kestack/connect-plugin-<name> build` writes `ui.mjs` and `ui.css`.
It warns of each `@kestack/`, `react` or `effect` module it bundled because
it is not in `SHARED_MODULES`: add such a module to `SHARED_MODULES` (and to
the shell's map in `cloud/src/plugin-page/shared.ts`, which the types
require) rather than ship a second copy. A module added there whose entry
file has code of its own, not only re-exports, is imported plainly there,
never with `?connect-shared`
([cloud/docs/shared-modules.md](../../cloud/docs/shared-modules.md)).

`ui.css` holds the Tailwind classes found in `src/`, but not in `src/server/`
or in tests, which are never drawn. Colors the page's host defines, as
`--failed-foreground`, are written as `text-(--failed-foreground,var(--destructive))`
so they have a fallback.

`pnpm -F connect-dev release:plugin <name> "<what changed>"`, then
`pnpm -F connect-dev lint`. Cut the Release last: any change to the kit
changes the Package, and so its hash.

## What the page gets, and what it does not

- Through `PluginUi.tree`, the tree's Layer has `ConnectUiHost` (`toast`,
  `confirm`, `copy`, `open`, and every Computer with this Plugin's
  Instances, a link to each, the Status Page), the page's `Store`, and the
  router. So `PluginUi.instances`, `readInstances`, `rpc`, `gate` and
  `status` work, on this Plugin's Instances only.
- It is drawn inside a `GestureProvider`, so `SwipeRow` works.
- The theme is Connect's: its cookie is shared by every host under the
  zone.
- The page does not show in Connect's Kabuki DevTools: it is its own
  Runtime.
