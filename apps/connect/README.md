# Connect

Makes each of the User's Computers reachable from anywhere, and runs their Plugins on them.

## Big picture

Connect is a folder of packages, not a package itself:

| Folder                            | Package                     | What it is                                                                                                                                                                                   |
| --------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`protocol/`](protocol/README.md) | `@kestack/connect-protocol` | What the CLI and Cloud say to each other: the Heartbeat, the signed forward and who may call it, and the shape of a built Plugin and where it is published. Imports nothing else of Connect. |
| [`plugin/`](plugin/README.md)     | `@kestack/connect-plugin`   | The kit a Plugin is written with: its actions and tables, its server and its UI, in three doors.                                                                                             |
| [`cli/`](cli/README.md)           | `@kestack/connect`          | The CLI, `ke-connect`, on each Computer: it runs the Plugins on the User's Plugin list, edits that list, and builds and checks a Plugin with `ke-connect build` and `ke-connect check`.      |
| [`cloud/`](cloud/README.md)       | `@kestack/connect-cloud`    | Cloud on one Worker: the Hub, its API, the Heartbeat, each User's Plugin list, every Plugin's door and the MCPs.                                                                             |
| [`plugins/`](plugins/)            | `@kestack/connect-plugin-*` | One package per Official Plugin: [`todos`](plugins/todos/README.md), the one to copy.                                                                                                        |
| [`dev/`](dev/README.md)           | `connect-dev`               | Where you work on Connect: runs every part at once, and tests the CLI, Cloud and a Plugin end to end.                                                                                        |

A Plugin runs at most once on each Computer, as a process or in Docker,
from a Release on GitHub or a folder the CLI builds. Each User has one
Plugin list, kept by Cloud, and every Computer runs what it lists; before
a newer Version is taken, the CLI checks that its tables can still read the
data kept there
([ADR 0037](docs/adr/0037-a-plugin-runs-once-on-a-computer.md),
[0044](docs/adr/0044-plugins-are-published-as-github-releases.md)). Every
call reaches a Computer through the one Worker, signed
([ADR 0041](docs/adr/0041-three-boxes-three-lines-always-through-the-worker.md)).

Connect's words are in [CONTEXT.md](CONTEXT.md), its rules for changing it
in [AGENTS.md](AGENTS.md), and its decisions in [docs/adr/](docs/adr/). Each
package keeps its own README and, where it has words of its own, its own
`CONTEXT.md`.
