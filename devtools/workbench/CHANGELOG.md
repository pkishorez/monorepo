# @kestack/workbench

## 0.0.20

### Patch Changes

- [#184](https://github.com/pkishorez/monorepo/pull/184) [`b914eef`](https://github.com/pkishorez/monorepo/commit/b914eef93eb0052fd51d4f5aeb09c797e6b65b4a) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Minor**

  - The first release on npm: a project's one `workbench.ts` describes every app with `app()` and `workbench()`, alone or in a group, for DevTools to run. An app is a program (`command`) or files (`staticSite`, with `routes` to other apps), in one or several `ways` of running it, each with its `env`, `secret()`s and `data`. `about` says what it is, and `onlyForTests` lists it with the tests of its group.
  - `scenario({ name, about }, async (run) => …)`, from `@kestack/workbench/scenario`, is a walkthrough of the real apps. `run` starts apps, opens browsers, Chrome or an iPhone's Safari, with Playwright's own `Page`, and reads an Instance's data folder, and `run.step` names each part. `workbench(apps, { scenarios })` names the file that lists them, in `Sections`. What several do first is a `setup()`, played once: name it as a Scenario's `after`, and it is handed what the Setup returned.
