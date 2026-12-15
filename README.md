# monorepo

## Everything I build, in one monorepo.

A collection of open-source TypeScript projects focused on Effect, monorepo
architecture, local developer tooling, data modeling and sync, and React.

The packages are developed together in a pnpm workspace and share the same
build, lint, test, formatting, and release infrastructure. Live demos of the
packages are at [docs.kishore.app](https://docs.kishore.app).

## Layout

The folders are the levels of the stack. Dependencies point down only.

| Folder                        | Level                                                                             |
| ----------------------------- | --------------------------------------------------------------------------------- |
| [`apps/`](./apps)             | What ships: products built on everything below.                                   |
| [`platform/`](./platform)     | The opinionated way to build a kestack app: the Web Platform, Shells and plugins. |
| [`foundation/`](./foundation) | No opinions, usable in any project: Kabuki, the Toolkits and small web pieces.    |
| [`devtools/`](./devtools)     | Tools for working on the code, beside the stack.                                  |

Each folder's `AGENTS.md` says what belongs there and what it may import.

## What's included

### Applications

| Workspace                  | Purpose                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------- |
| [`apps/docs`](./apps/docs) | Live demos of the public packages, a plain TanStack Start app deployed to Cloudflare Workers. |

## kestack packages

These packages are published under the `@kestack` npm scope (plus
`use-effect-ts`). They release in three version groups, so keep each group
on one version: the stack (ai-toolkit, auth-toolkit, replica-toolkit, rpc-toolkit,
std-toolkit and web-platform), DevTools (devtools and effect-tracer) and Connect
(connect and connect-plugin). kabuki, use-gesture and `use-effect-ts` depend
on nothing here and version on their own. See [ADR 0009](./docs/adr/0009-two-version-groups-the-stack-and-devtools.md).

### Toolkits

| Workspace                                                                      | Package                                                                              | Purpose                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`foundation/toolkits/std-toolkit`](./foundation/toolkits/std-toolkit)         | [`@kestack/std-toolkit`](https://www.npmjs.com/package/@kestack/std-toolkit)         | Single-table data modeling, schema evolution, database adapters, and a local copy on each device.                                                                                                                                                                                         |
| [`foundation/toolkits/replica-toolkit`](./foundation/toolkits/replica-toolkit) | [`@kestack/replica-toolkit`](https://www.npmjs.com/package/@kestack/replica-toolkit) | A copy of backend data in the browser for Kabuki apps: collections and singles on TanStack DB, kept in OPFS, IndexedDB or memory, with optimistic mutations.                                                                                                                              |
| [`platform/web-platform`](./platform/web-platform)                             | [`@kestack/web-platform`](https://www.npmjs.com/package/@kestack/web-platform)       | The Web Platform: a web app from one config, as a PWA on TanStack Start with its Theme, its APIs on a cloud or a device Backend, several Accounts with one Session each, the screens before sign-in, and the server; plus the components, input, forms and Recipes to build screens with. |
| [`foundation/toolkits/ai-toolkit`](./foundation/toolkits/ai-toolkit)           | [`@kestack/ai-toolkit`](https://www.npmjs.com/package/@kestack/ai-toolkit)           | Claude Code, Codex, OpenCode, Antigravity and any ACP agent as stateless Effect Services, each typed in its own harness's words, with a fake for each.                                                                                                                                    |
| [`apps/connect/cli`](./apps/connect/cli)                                       | [`@kestack/connect`](https://www.npmjs.com/package/@kestack/connect)                 | Makes a computer reachable by its User from anywhere: `ke-connect` signs in, opens a Cloudflare tunnel, and runs the Plugins Connect Cloud enables for it. Rewritten as Connect v2; private until it is published again.                                                                  |
| [`foundation/toolkits/rpc-toolkit`](./foundation/toolkits/rpc-toolkit)         | [`@kestack/rpc-toolkit`](https://www.npmjs.com/package/@kestack/rpc-toolkit)         | Effect RPC and HttpApi with Middleware, three Transports with a fixed protocol, and Cloudflare deploys.                                                                                                                                                                                   |
| [`foundation/toolkits/auth-toolkit`](./foundation/toolkits/auth-toolkit)       | [`@kestack/auth-toolkit`](https://www.npmjs.com/package/@kestack/auth-toolkit)       | Shared authentication worker, sessions, and authorization integrations.                                                                                                                                                                                                                   |
| [`foundation/web/use-gesture`](./foundation/web/use-gesture)                   | [`@kestack/use-gesture`](https://www.npmjs.com/package/@kestack/use-gesture)         | Touch gestures for React on the web: every finger of a touch in nested Gesture Zones, as Motion values, and the Swipe, Sidebar and Pull to Refresh built on them.                                                                                                                         |

### Developer tools

| Workspace                                  | Package                                                                          | Purpose                                                                                            |
| ------------------------------------------ | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [`devtools/devtools`](./devtools/devtools) | [`@kestack/devtools`](https://www.npmjs.com/package/@kestack/devtools)           | Local DevTools server for traces, logs, and architecture, plus Client Commands for reading traces. |
| [`devtools/tracer`](./devtools/tracer)     | [`@kestack/effect-tracer`](https://www.npmjs.com/package/@kestack/effect-tracer) | In-process recording and OTLP export for Effect traces and logs.                                   |

## Stand-alone packages

These keep their own names and versions.

| Workspace                                                        | Package                                                            | Purpose                                                 |
| ---------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------- |
| [`foundation/kabuki`](./foundation/kabuki)                       | [`@kestack/kabuki`](https://www.npmjs.com/package/@kestack/kabuki) | An app as one tree of Actors on Effect, drawn by React. |
| [`foundation/web/use-effect-ts`](./foundation/web/use-effect-ts) | [`use-effect-ts`](https://www.npmjs.com/package/use-effect-ts)     | React hooks for running and consuming Effect programs.  |

## Single-table design toolkit

[`@kestack/std-toolkit`](./foundation/toolkits/std-toolkit) ([npm](https://www.npmjs.com/package/@kestack/std-toolkit))
is a published package containing a set of composable modules for
database-agnostic single-table design:

| Entry point                        | Purpose                                                                                |
| ---------------------------------- | -------------------------------------------------------------------------------------- |
| `@kestack/std-toolkit/core`        | Shared entity, metadata, broadcasting, and error primitives.                           |
| `@kestack/std-toolkit/eschema`     | Versioned, self-migrating schemas built on Effect Schema, including the `eschema` CLI. |
| `@kestack/std-toolkit/db`          | Portable Table and Entity definitions and operations.                                  |
| `@kestack/std-toolkit/db/dynamodb` | DynamoDB binding, setup, expressions, and native operations.                           |
| `@kestack/std-toolkit/db/sqlite`   | SQLite binding and setup, with separate runtime driver entrypoints.                    |
| `@kestack/std-toolkit/db/idb`      | IndexedDB binding and explicit Store setup.                                            |
| `@kestack/std-toolkit/replica`     | A fresh local copy of your data on each device, read by Kabuki Actors.                 |

See the [std-toolkit README](./foundation/toolkits/std-toolkit/README.md) for installation and
entry-point documentation.

## Toolchain

- TypeScript and Effect
- pnpm workspaces
- Vite+ for repository-wide tasks
- Vitest for tests
- Changesets for package versioning and npm releases
- GitHub Actions, with the scripts in [docs/ci.md](./docs/ci.md)

## Getting started

The release workflow uses Node.js 24 and pnpm 11.

```bash
corepack enable
pnpm install
```

Run a task across all workspaces that define it:

```bash
pnpm build
pnpm lint
pnpm test
pnpm fmt
```

To work on one project, filter by its workspace name:

```bash
pnpm --filter docs dev
pnpm --filter @kestack/std-toolkit test
pnpm --filter @kestack/web-platform lint
```

Other useful repository commands:

| Command          | Purpose                                                           |
| ---------------- | ----------------------------------------------------------------- |
| `pnpm dev`       | Start the development tasks exposed by the workspaces.            |
| `pnpm clean`     | Remove generated `dist` directories and installed `node_modules`. |
| `pnpm changeset` | Describe a publishable package change.                            |
| `pnpm version`   | Apply pending changesets and update package versions.             |
| `pnpm release`   | Publish versioned packages to npm.                                |

Releases from `main` are managed by Changesets through the GitHub Actions
release workflow.
