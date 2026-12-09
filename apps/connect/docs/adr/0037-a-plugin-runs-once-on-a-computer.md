# A Plugin runs once on a Computer, and works across Computers itself

> Replaces [ADR 0022](./0022-a-plugin-runs-as-named-instances.md).

A Plugin runs at most once on each Computer: there are no Instances. A
Plugin that wants several separate sets of data, or to work across the
User's Computers, does it itself, in its own data and its own Plugin UI,
which already reads every Computer from the Directory. Connect never copies
data between Computers.

Instances gave every Plugin a second name, a second level in every path,
key and route, and screens to add and remove them, for a need no Plugin had:
a Plugin knows far better than Connect what a second "copy" of it means.

## Consequences

- A Plugin's data folder, Asset Refs and calls lose the instance level:
  `plugins/<plugin>/` on a Computer. The CLI moves today's
  `plugins/<plugin>/default/` there once, so no data is lost.
- The Runner and Stopped are set per Plugin on each Computer.
