# Agent instructions

This monorepo is kestack: packages for building full-stack Effect apps, and
the apps built on them. The words it uses are in [CONTEXT.md](CONTEXT.md).
Every level folder has its own `AGENTS.md`. Read each one on the path from
here to the code you change.

## The map

Four folders: three levels, and one beside them.

```
apps/          what ships: products built on everything below
platform/      the opinionated way to build a kestack app
foundation/    no opinions: usable in any project
devtools/      tools for working on the code, beside the stack
```

`deprecated/` holds code that is no longer built, kept to read while its
replacement is written. Nothing imports it; see its
[README](deprecated/README.md).

Dependencies point down only: `apps → platform → foundation`.

- `foundation/` never imports `platform/`, `apps/` or `devtools/`.
- `platform/` imports `foundation/`, never `apps/` or `devtools/`.
- `devtools/` may import `platform/` and `foundation/`, never `apps/`.
- `apps/` may import all three. An app never imports another app.

If code needs something from a higher level, it is in the wrong folder, or
the thing it needs is. Move one of them down; never import upward.

## Where new code goes

- Useful in a project that is not kestack: `foundation/`.
- A choice every kestack app gets without asking: `platform/`.
- Needed by one app only: inside that app, such as `apps/<app>/plugins/`.
  When a second app needs it, it moves down a level as it is.
- Helps write, check or inspect code, and never ships inside an app:
  `devtools/`.

Inside a package, a thing lives with what uses it, as deep as it can go. Only
what several parts share sits above them, at the nearest level. Read
[docs/folders.md](docs/folders.md) before you add, move or review a folder.

A new package folder must match a glob in `pnpm-workspace.yaml`.

## One change, one module

Every responsibility is one module: a folder with a small door, which
everything else reaches only through that door. Changing or removing it then
touches that folder and the few lines that plug it in, and nothing else.

- Before you build, ask: can this be a module of its own? What would removing
  it take? If the answer is edits across the codebase, find a better
  abstraction first.
- Prefer a surgical change to one spread across the codebase. When a change
  has to touch many places, say so and why before you write it.
- A proposal shows the folder, each line outside it that changes, and what
  removing it takes.
- A fix goes in the module that already owns the behaviour, never in a new one
  around it.

## Moving a package

A folder may move; a package name never changes, because it is published.
When a package moves:

- Update `repository.directory` in its `package.json`.
- Update every relative path that crosses the package: `tsconfig.json`
  `extends`, `vitest.config.ts`, `monoverse.json`
  `$schema`, and Markdown links.
- Update the Xcode projects in `apps/*/ios/App/App.xcodeproj/project.pbxproj`
  when a Shell Plugin moves. Their paths are relative to `ios/App/`.
- Run `pnpm install`, then `pnpm lint`.

## The files each folder keeps

| File         | For            | Holds                                                                                                                             |
| ------------ | -------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `README.md`  | People and npm | What a package does and how to use it, in the shape of [docs/readme-conventions.md](docs/readme-conventions.md). Read that first. |
| `CONTEXT.md` | Everyone       | The words this folder uses, and the ones to avoid.                                                                                |
| `AGENTS.md`  | Agents         | What this level is, what belongs here, and the rules for working here.                                                            |
| `docs/adr/`  | Everyone       | Decisions. Never rewrite an old ADR; add a new one and mark the old one replaced.                                                 |

Never add a `CLAUDE.md`. Claude Code reads `AGENTS.md`. Never repeat
`CONTEXT.md` or a README in an `AGENTS.md`; link to it.

Decisions for the whole repo are in [docs/adr/](docs/adr/).

## Simple over complex

The owner prefers a simple solution to a complex one, even when the simple one
does less or runs a little slower. This holds everywhere in the monorepo: every
package and every app has the same high bar.

- Push back at once when a request needs a complex implementation. Before
  writing code, say that the complexity is not worth it, say why, and offer
  the simplest thing that would do, "do nothing" included. Build the complex
  version only if the owner still asks for it.
- No hacks, however small or contained: no side channel such as a value
  handed over on `window`, and no second copy of what other code already
  says. Build the proper abstraction, or leave the feature out.
- An abstraction needs a real use in this repo today. A use that may come
  later is not a reason.

## Names

A name says what kind of thing it is, so a reader knows from the name alone
whether it is pure, does IO, runs forever, or is a Layer.

| Kind                      | Shape                          | Example              |
| ------------------------- | ------------------------------ | -------------------- |
| RPC handlers              | `handlersFor<Asker>`           | `handlersForCloudUi` |
| A request handler         | `<part>Handler`                | `cloudHandler`       |
| A Layer                   | `<what it uses><Service>Layer` | `localTunnelLayer`   |
| An Effect that does IO    | verb + noun                    | `listComputers`      |
| An Effect that never ends | `run<Thing>`                   | `runServer`          |
| A pure read of state      | the noun it gives back         | `onlineComputers`    |
| A yes or no               | `is…`, `has…`                  | `isEmpty`            |

- "For" follows a noun, as in `CloudServerForCloudUi` and `handlersForCloudUi`;
  a name never starts with it.
- Never `…Of` or `…From`: each hides whether the thing is pure or does IO.
- Folders nest by owner, then audience: `contracts/src/cloud-server/for-cloud-ui/`,
  `rpc/for-cloud-ui/`, `services/cloud/`.

## Running and debugging apps

**Everything goes through DevTools.** It runs the apps, opens browsers on them
and shows both to the user, and its MCP tools do the same for you.

- Keep it running. If nothing answers at `http://127.0.0.1:14400`, start it.
- Run, look at, use and debug an app only with the `devtools` MCP tools. Never
  start a server by hand or use another browser tool for an app that is in
  [workbench.ts](workbench.ts).
- How is in the `workbench` skill. Read it before you run an app, and before
  you say that a change to one works.

## Rules

- Every `package.json` script and GitHub workflow follows
  [docs/scripts.md](docs/scripts.md): `dev` is always real, `dev:fake` is fake
  mode, and `start` runs what `build` made.
- Before designing, building or reviewing a screen, use the
  `web-platform-guidelines` skill. It holds the words the user names UI by.
- A drawer holds nothing to type in. Anything with a field is
  `<Dialog phone="top">`. Why is in
  [platform/web-platform/docs/touch.md](platform/web-platform/docs/touch.md).
- Before writing, moving or reviewing code in a Kabuki app, use the
  `kabuki-guidelines` skill.
- Before changing anything on the docs website, `apps/docs`, its words, pictures
  and voice included, use the `docs` skill.
- Every changeset bumps `patch`, breaking changes included: the packages are
  still on `0.x`. The exception is a plugin with native code, on `1.x`: it
  bumps `minor` for something new a website may use and `major` for a
  break, because installed apps carry it. See
  [docs/plugins.md](docs/plugins.md#a-plugins-version).
- Each package has one changeset, `.changeset/<package>.md`: add to it, never a
  second one. Its lines are in three lists, **Breaking**, **Minor** and
  **Patch**, and say what changes for someone on the version npm has now, so
  what came and went in between is not in it.
- A break also starts its own line with `**Breaking:**`, and its first
  sentence says what breaks. **Deploy to production** warns with it.
- Releases go in the version groups of
  [.changeset/config.json](.changeset/config.json). Keep each group on one
  version. What an app is built with is one group, as those packages ask for
  exact versions of each other; DevTools is another. Any other package has a
  version of its own.
- Merge PRs with `gh pr merge --rebase`, never squash, so every commit lands
  on `main` as it is. Push `main` before branching from it, so a PR carries
  only its own commits.

## Tests

A test earns its place: it checks one clear behaviour, and breaking that would
cause a real problem. Each kind has one job:

| Kind              | Checks                                                                                |
| ----------------- | ------------------------------------------------------------------------------------- |
| **Unit test**     | One rule, in every combination that matters, without a screen.                        |
| **Contract test** | A real Service and its Fake do the same, or old and new versions still work together. |
| **Flow**          | What a person does in one app, from opening it, on its Fakes, a failure included.     |
| **Scenario**      | A main journey on the real app. Run by hand, never on GitHub.                         |

- Never test class names, markup, exact copy, what the types already prove,
  or a Fake alone, unless its real Service cannot run in a test.
- Check a rule once, at the lowest kind that can. Many inputs to one rule are
  one test that names the input that failed.
- Never wait in real time: use a fake clock, or wait for the condition.
- Before you delete a test, find what still covers it and look in its history.
  One that came from a bug stays.
- Which file a Kabuki app's test goes in is in
  [testing.md](foundation/kabuki/docs/testing.md).

## Shipping

Merging to `main` updates staging. Merging the pull request
**Deploy to production** publishes the packages and ships Docs, Auth and Connect to
production. How is in
[docs/ci.md](docs/ci.md#staging-and-production).

- Never merge **Deploy to production** unless the user asks for it.
- Add first, remove later. What is live, old apps and open pages included,
  must keep working with the new code; remove the old way in a later release.
- Fix forward. Never deploy an older commit over newer data.
- Every bug found in production gets a test that fails without its fix.
- Testing uses test accounts and the `kestack.dev` domain, never anyone's
  real data. An address comes from the Stage, never typed into app code.

## Before you finish

- For every package you touched, `pnpm -F <package> lint` and
  `pnpm -F <package> test` pass.
- After a package moves or a dependency between packages changes,
  `pnpm lint:monoverse` and `pnpm lint:syncpack` pass.
