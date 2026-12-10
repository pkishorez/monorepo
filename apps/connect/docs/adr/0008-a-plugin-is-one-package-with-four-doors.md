# A Plugin is one package with four doors

> **Status:** replaced by [ADR 0042](./0042-a-plugin-is-tables-actions-and-a-ui.md).

Each Plugin is one workspace package, `apps/connect/plugins/<name>/`, with
four doors: `contract`, `server`, `ui` and `fake`. The Plugin Contract runs
nothing. It holds the Plugin's name, what it is about, its Plugin API and
Plugin MCP, and whether it has a Plugin UI (how many Computers it works
on is its Plugin UI's to decide, [ADR 0018](0018-the-app-is-built-in-levels.md)). So the App, the Plugin Server, the
Plugin Fake and any other Plugin import one thing, and the doors keep Node
code out of the App's build. `contract` and `server` are always there; `ui`
only when the Plugin has screens, and `fake` only when it has Edges. It is called the Contract, not the Definition,
because a Definition is Kabuki's Shape and Build together.

## Considered Options

- **One package per side** (`<name>-server`, `<name>-ui`): rejected. Every
  change to the API touches two or three packages that always move together.
- **Plugins inside `cloud/` and `ke-connect/`**: rejected. A Plugin's sides
  would be scattered across two folders and couldn't be found in one place.
