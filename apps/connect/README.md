# Connect

Makes each of the User's Computers reachable from anywhere, and runs their Plugins on them.

## Big picture

Connect is a folder of packages, not a package itself:

| Folder                            | Package                     | What it is                                                                                                                                                                                      |
| --------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`protocol/`](protocol/README.md) | `@kestack/connect-protocol` | What the CLI and Cloud say to each other: the Heartbeat, the signed forward and who may call it, and the shape of a built Plugin and where it is published. Imports nothing else of Connect.    |
| [`plugin/`](plugin/README.md)     | `@kestack/connect-plugin`   | What a Plugin is and the kit to build one: the Plugin Contract, the Host API, and the helpers that serve a Plugin, draw its Plugin UI, test it and build a Version with `connect-plugin build`. |
| [`cli/`](cli/README.md)           | `@kestack/connect`          | The CLI, `ke-connect`, on each Computer: it runs the Plugins of the User's Collection that are on for it, and `ke-connect upload` puts a Plugin the User built into their Collection.           |
| [`cloud/`](cloud/README.md)       | `@kestack/connect-cloud`    | Cloud: the Hub and the Cloud API on one Worker, each User's Collection, and every Plugin UI on its own subdomain.                                                                               |
| [`plugins/`](plugins/)            | `@kestack/connect-plugin-*` | One package per Official Plugin, each with its Version Log, `versions.json`: [`todos`](plugins/todos/README.md), the one to copy.                                                               |
| [`dev/`](dev/README.md)           | `connect-dev`               | Where you work on Connect: runs every part at once, adds a Version to an Official Plugin's Version Log, and tests the CLI against a real Cloud.                                                 |

A Plugin runs at most once on each Computer, as a process or in Docker, and
knows only the address it serves on, its data folder, and the Host API it
tells its Status to; one that works across Computers does so itself
([ADR 0020](docs/adr/0020-a-plugin-is-a-server-on-the-address-it-is-given.md),
[0021](docs/adr/0021-a-runner-starts-a-plugin-as-a-process-or-in-docker.md),
[0037](docs/adr/0037-a-plugin-runs-once-on-a-computer.md)). Every Plugin
lives in the User's Collection, kept by Cloud: the Official Plugins and the
ones they Upload, which Cloud refuses when they would break stored data
([ADR 0038](docs/adr/0038-every-plugin-is-in-the-users-collection.md),
[0040](docs/adr/0040-a-version-carries-its-tables-and-a-forced-one-starts-afresh.md)). Each
Plugin UI is on its own subdomain, and the Hub frames it
([ADR 0039](docs/adr/0039-a-plugin-ui-is-on-its-own-subdomain.md)).

Connect's words are in [CONTEXT.md](CONTEXT.md), its rules for changing it
in [AGENTS.md](AGENTS.md), and its decisions in [docs/adr/](docs/adr/). Each
package keeps its own README and, where it has words of its own, its own
`CONTEXT.md`.
