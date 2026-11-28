# Fake mode runs each Plugin Server in the tab and fakes only its Edges

In fake mode a Computer is its real Plugin Servers, run in the tab and
called over the in-process Transport, with their Plugin API and Plugin MCP
handlers as they are. Only what a browser cannot have, such as a disk or a
process, is faked, by the Plugin Fakes in each Plugin's `fake` door. No
Plugin API or MCP is ever faked whole, so a Plugin's logic is written once,
as the root rule for the Middle asks. This replaces the hand-written
stand-ins of [ADR 0007](./0007-fake-mode-fakes-each-plugin-not-ke-connect.md).

## Consequences

- A Plugin Server's code must be safe to load in a browser, with Node only
  behind its Edges.
- A Plugin's Std Tables use IndexedDB in the tab. Storage is not an Edge, so
  it has no Plugin Fake.
