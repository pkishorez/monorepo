---
'@kestack/connect-plugin': patch
---

First release. `@kestack/connect-plugin` is the kit a Connect Plugin is built with: the actions people and agents call, the tables it keeps on each Computer, and its UI.

**Minor**

The Plugin, from `.`

- `Action.query` reads and `Action.mutation` changes something, with a `risk`: `safe`, `warning` or `danger`. The last two wait for your approval in a Chat. `Action.stream` is followed by the UI.
- `Plugin.define` declares the Plugin: its tables and actions, the keys, agents, files and network it needs, whether it takes links shared from other apps, and whether it runs only as a process or in Docker.

Its server, from `/server`

- `Plugin.server` takes one typed handler per action, and `checks` a Computer must pass before the Plugin starts, such as `Plugin.hasProgram`.
- `Plugin.table`, `files`, `status`, `key`, `models`, `apps` and `caller` give a handler what it needs. `Plugin.test` runs the whole server in memory.

Its UI, from `/ui`

- `Plugin.ui` draws the Plugin inside Connect. The kit owns the page: its title, what is wrong and why, the list of Computers, and About, with updates and what this device keeps.
- `Plugin.collection` keeps each Computer's rows with `@kestack/replica-toolkit`. Read and write them with `Replica`, from the same path. In Connect's phone apps they stay on the device, offline too.
- `PageShell` and `PageStack` lay out pages that swipe back. `Immersive` and `Watch` take the whole screen.
- `Files` keeps a Computer's files on this device, and `Host` reaches the phone: taps, notifications, shared links, downloads and saving a file.
- `Card.for` draws what a Chat shows before a change runs.
- Every app has a Chat with its agent. What was said stays on the device, opens offline, and catches up by itself after a dropped connection. It opens from a chat button in the page's header, never over the Plugin's own controls; `PageShell` takes `chat={false}` to leave it out. On a phone it covers the whole screen, the Hub's tab bar included, and a swipe right closes it. Its field, and a PageShell.s Dock, ride the keyboard up while the header stays still. The list of Chats and the agents to pick from are kept on the device too, and a Chat event of a kind the kit does not know is skipped.
- A Computer that runs the app with actions this page can't call says **Update required** in the page's header, and keeps what it showed, read-only, until it updates. With nothing kept, the page says to update it from Computers in Connect.
- `fakeConnect` and `fakeHost` give Stories and tests every way Connect and its Computers can go wrong, `ComputerNeedsUpdate` and `ComputerUpdates` among them.
- A Plugin keeps its actions in a committed `actions.snapshot.json`, checked by a test with `expectContractShippable` from `@kestack/rpc-toolkit/snapshot/vitest`.
