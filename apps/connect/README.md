# Connect

Makes each of the User's Computers reachable from anywhere, and runs Plugins on them.

## Big picture

Connect is a folder of packages, not a package itself:

| Folder                      | Package                     | What it is                                                                                                                                                                                                                                                                                                     |
| --------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`cli/`](cli/README.md)     | `@kestack/connect`          | `ke-connect`, the program on each Computer.                                                                                                                                                                                                                                                                    |
| [`cloud/`](cloud/README.md) | `@kestack/connect-cloud`    | The App and the Cloud API on one Worker.                                                                                                                                                                                                                                                                       |
| [`plugins/`](plugins/)      | `@kestack/connect-plugin-*` | One package per Plugin: [`todos`](plugins/todos/README.md), the one to copy, [`bot`](plugins/bot/README.md), which chats with Claude Code over the other Plugins' MCPs, [`video`](plugins/video/README.md), and [`code`](plugins/code/README.md), for real coding work with Claude Code, Codex or Antigravity. |
| [`custom/`](custom/)        | `@kestack/connect-custom-*` | One package per Custom Plugin, the User's own, run from a Computer's folder and drawn in a Sandbox: [`notes`](custom/notes/README.md), [`board`](custom/board/README.md) and [`habits`](custom/habits/README.md) ([ADR 0032](docs/adr/0032-a-custom-plugin-runs-in-a-sandbox.md)).                             |
| [`dev/`](dev/README.md)     | `connect-dev`               | Where you work on Connect: runs every part at once, releases each Plugin, and tests the CLI against a real Cloud.                                                                                                                                                                                              |

A Plugin runs on a Computer as named Instances, each started as a process
or in Docker, and knows only the address it serves on, its data folder, and
the Host API it tells its Status to
([ADR 0020](docs/adr/0020-a-plugin-is-a-server-on-the-address-it-is-given.md),
[0021](docs/adr/0021-a-runner-starts-a-plugin-as-a-process-or-in-docker.md),
[0022](docs/adr/0022-a-plugin-runs-as-named-instances.md)).

Connect's words are in [CONTEXT.md](CONTEXT.md) and the decisions in
[docs/adr/](docs/adr/). Each package keeps its own README and, where it has
words of its own, its own `CONTEXT.md`.
