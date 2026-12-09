# Connect

Makes each of the User's Computers reachable from anywhere, and runs Plugins on them.

## Big picture

Connect is a folder of packages, not a package itself:

| Folder                        | Package                     | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`plugin/`](plugin/README.md) | `@kestack/connect-plugin`   | What a Plugin is and the kit to build one: the Plugin Contract, the Host API, the Link paths, and the helpers that serve a Plugin, draw its page, test it and build it into a Package with `connect-plugin build`. Every Plugin builds on it, and every other package imports its contracts.                                                                                                                                                                                                                                        |
| [`cli/`](cli/README.md)       | `@kestack/connect`          | `ke-connect`, the program on each Computer: it runs the Instances Connect Cloud lists.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| [`cloud/`](cloud/README.md)   | `@kestack/connect-cloud`    | The App and the Cloud API on one Worker, with every official Package in R2. The App draws every Plugin's page in one PluginHost.                                                                                                                                                                                                                                                                                                                                                                                                    |
| [`plugins/`](plugins/)        | `@kestack/connect-plugin-*` | One package per Plugin. Official ones have a `releases.json` and ship from Connect Cloud: [`todos`](plugins/todos/README.md), the one to copy, [`bot`](plugins/bot/README.md), which chats with Claude Code over the other Plugins' MCPs, [`video`](plugins/video/README.md), and [`code`](plugins/code/README.md), for real coding work with Claude Code, Codex or Antigravity. The others, [`notes`](plugins/notes/README.md), [`board`](plugins/board/README.md) and [`habits`](plugins/habits/README.md), are not released yet. |
| [`dev/`](dev/README.md)       | `connect-dev`               | Where you work on Connect: runs every part at once, releases each official Plugin and tests `ke-connect` against a real Connect Cloud.                                                                                                                                                                                                                                                                                                                                                                                              |

A Plugin runs on a Computer as named Instances, each started as a process
or in Docker, and knows only the address it serves on, its data folder, and
the Host API it tells its Status to
([ADR 0020](docs/adr/0020-a-plugin-is-a-server-on-the-address-it-is-given.md),
[0021](docs/adr/0021-a-runner-starts-a-plugin-as-a-process-or-in-docker.md),
[0022](docs/adr/0022-a-plugin-runs-as-named-instances.md)). Every Plugin ships
as a Package from Connect Cloud, and each Plugin's page is its own page
([ADR 0038](docs/adr/0038-every-plugin-is-in-the-users-collection.md),
[ADR 0039](docs/adr/0039-a-plugin-ui-is-on-its-own-subdomain.md)).

Connect's words are in [CONTEXT.md](CONTEXT.md) and the decisions in
[docs/adr/](docs/adr/). Each package keeps its own README and, where it has
words of its own, its own `CONTEXT.md`.
