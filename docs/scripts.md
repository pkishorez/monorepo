# Scripts

One word means one thing in every `package.json`, so a person, an agent, CI
and the Workbench all run any package the same way.

| Script       | What it does                                                                                        |
| ------------ | --------------------------------------------------------------------------------------------------- |
| `lint`       | Checks format, lint rules, types (`lint:tsc`) and `monoverse lint`                                  |
| `test`       | Runs the tests once                                                                                 |
| `build`      | Makes what ships                                                                                    |
| `start`      | Runs what `build` made, with every setting from its env                                             |
| `start:fake` | The same, with a fake in place of an outside service it cannot do without: the Auth Worker's Google |
| `dev`        | Runs it for real while you write it. It never reaches production                                    |
| `dev:fake`   | Runs it in fake mode: no network, no sign-in, nothing else to start                                 |
| `build:fake` | Makes the fake mode a static site, for a test or the Workbench to open                              |
| `generate`   | Writes files that are kept in Git                                                                   |

- **`dev` is always real.** An app that has only a fake mode to develop in has
  `dev:fake` and no `dev`.
- **The word comes first, what it is for after it**: `build:desktop`,
  `test:e2e`, `dev:mobile`, `generate:db`. A plain word is the main one.
- **`start` builds nothing**, and names no port or address: it takes `PORT` and
  the rest from its env, and stops when one it needs is missing.
- **A script nobody runs goes.** Watching is `pnpm exec`, and formatting is
  `pnpm fmt` at the root.
- A script only one package has, such as Slides' `deck`, is named for what it
  does and explained in that package's README.

## Who has what

|                                        | `lint` | `test`     | `build`   | `start` | `dev`     | `dev:fake`       |
| -------------------------------------- | ------ | ---------- | --------- | ------- | --------- | ---------------- |
| Package: a toolkit, Kabuki, a plugin   | yes    | yes        | yes       | –       | –         | –                |
| Static site: the Cloud UI              | yes    | yes        | yes       | –       | if useful | with a fake mode |
| Program: the Launcher, Cloud, DevTools | yes    | yes        | yes       | yes     | if useful | with a fake mode |
| Deployed app: Hybrid, Docs             | yes    | with tests | if needed | –       | yes       | with a fake mode |
| The Auth Worker                        | yes    | –          | –         | yes     | yes       | –                |

- A static site has no `start`: a static server serves the files `build` made.
- A deployed app is built and deployed by Alchemy in CI. It has a `build` only
  when something else needs one.
- The Auth Worker's `start` is `alchemy dev` too, with the real Google, and its
  `start:fake` runs over what its packages' `build` made.
- A program that only another program runs, such as the Connect server, has no
  `start`.
- Cloud's `start` is `alchemy dev`, which is how a Worker runs on this machine.
  It still reloads when its source is edited.

A package that builds to `dist/` with TypeScript has exactly these:

```json
{
  "build": "rm -rf dist && tsc -p tsconfig.build.json",
  "lint": "vp check && pnpm lint:tsc && monoverse lint",
  "lint:tsc": "tsc --noEmit",
  "test": "vitest run"
}
```

The root `lint` checks format, lint rules and imports for the whole repo at once,
then runs each package's `lint:tsc`. So every package needs a `lint:tsc`.

## GitHub Actions

- **There are three workflows**: `release.yml`, "Verify and ship", which npm
  trusts by its name, `deploy.yml` and `cleanup.yml`. New work is a job in one
  of them, never a workflow for one app.
- **It runs the scripts above**, never a copy of what one does. Alchemy's own
  commands (`plan`, `deploy`, `destroy`, `state`) are the exception: only CI
  deploys, so no package has a script for them.
- **It sets up with [`actions/setup`](../.github/actions/setup/action.yml)**,
  the one place that names the Node version.
- **It installs with `--frozen-lockfile`**, and filters with `--filter` when it
  needs one app.
- **Every step has a name**, and logic longer than a few lines is a tested
  script in `.github/scripts/`.

What each workflow is for is in [ci.md](ci.md).
