# Connect

Reach your own Computers from anywhere, and run Apps on them.

Connect is a family of packages, not one. Its words are in
[CONTEXT.md](CONTEXT.md), and the rules for working on it in
[AGENTS.md](AGENTS.md).

| Folder                                        | Package                         | What it is                                                          |
| --------------------------------------------- | ------------------------------- | ------------------------------------------------------------------- |
| [`cloud/server/`](cloud/server/README.md)     | `@kestack/connect-cloud-server` | On Cloudflare: introduces everyone, keeps choices and every App     |
| [`cloud/ui/`](cloud/ui/README.md)             | `@kestack/connect-cloud-ui`     | What the User sees: their Computers and their Apps                  |
| [`launcher/`](launcher/README.md)             | `@kestack/connect`, on npm      | The CLI a User installs: signs in, keeps the Connect server running |
| [`connect/server/`](connect/server/README.md) | `@kestack/connect-server`       | On each Computer: makes it reachable, and runs its Apps             |
| [`connect/sdk/`](connect/sdk/README.md)       | `@kestack/connect-sdk`, on npm  | The one package an App imports                                      |
| [`apps/todos/`](apps/todos/README.md)         | `@kestack/connect-app-todos`    | The first App                                                       |
| [`contracts/`](contracts/README.md)           | `@kestack/connect-contracts`    | Everything one part may ask another, with versions                  |
| [`releases/`](releases/README.md)             | `@kestack/connect-releases`     | Checks built Connect and App releases and publishes them to R2      |
| [`world/`](world/README.md)                   | `@kestack/connect-world`        | All of Connect in one page, to test what goes wrong                 |
| [`scenarios/`](scenarios/README.md)           | `@kestack/connect-scenarios`    | Walkthroughs of the real Connect, played by the Workbench           |

How an App is made, published, chosen, run and shown is told in
[docs/apps.md](docs/apps.md).

## Try it

```sh
pnpm -F @kestack/connect-world dev:fake
```

Opens Connect on a [fake world](world/README.md): two Computers of Ada's, each
with its own Launcher and Connect server, all running in the page. DevTools has
the Scenes and the Fakes.
