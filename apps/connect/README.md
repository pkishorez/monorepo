# Connect

Reach your own Computers from anywhere, and run Apps on them.

Connect is a family of packages, not one. Its words are in
[CONTEXT.md](CONTEXT.md), and the rules for working on it in
[AGENTS.md](AGENTS.md).

| Folder                                        | Package                           | What it is                                                          |
| --------------------------------------------- | --------------------------------- | ------------------------------------------------------------------- |
| [`cloud/server/`](cloud/server/README.md)     | `@kestack/connect-cloud-server`   | On Cloudflare: introduces everyone, keeps choices and every App     |
| [`cloud/ui/`](cloud/ui/README.md)             | `@kestack/connect-cloud-ui`       | What the User sees: their Computers and their Apps                  |
| [`launcher/`](launcher/README.md)             | `@kestack/connect`, on npm        | The CLI a User installs: signs in, keeps the Connect server running |
| [`connect/server/`](connect/server/README.md) | `@kestack/connect-server`         | On each Computer: makes it reachable, and runs its Apps             |
| [`connect/sdk/`](connect/sdk/README.md)       | `@kestack/connect-sdk`, on npm    | The one package an App imports                                      |
| [`bring-computer/`](bring-computer/README.md) | `@kestack/connect-bring-computer` | How to bring a Computer, drawn by both UIs                          |
| [`apps/todos/`](apps/todos/README.md)         | `@kestack/connect-app-todos`      | The first App                                                       |
| [`contracts/`](contracts/README.md)           | `@kestack/connect-contracts`      | Everything one part may ask another, with versions                  |
| [`releases/`](releases/README.md)             | `@kestack/connect-releases`       | Checks built Connect and App releases and publishes them to R2      |
| [`scenarios/`](scenarios/README.md)           | `@kestack/connect-scenarios`      | Walkthroughs of the real Connect, played by the Workbench           |

How an App is made, published, chosen, run and shown is told in
[docs/apps.md](docs/apps.md).

## Try it

Each part with screens runs alone in a page, everything around it pretended:

```sh
pnpm -F @kestack/connect-cloud-ui dev:fake
pnpm -F @kestack/connect-ui dev:fake
pnpm -F @kestack/connect-app-todos dev:fake
pnpm -F @kestack/connect-app-library dev:fake
```

DevTools, over the page, has its Scenes, which jump to a place, and its Moves,
which play what may happen now. All of Connect for real is in
[Try it](AGENTS.md#try-it).
