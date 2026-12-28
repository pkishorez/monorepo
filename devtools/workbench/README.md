# @kestack/workbench

The workbench.ts a project writes for DevTools' Workbench: its apps, how each is built and run, the env each is given and its instances

## Big picture

DevTools' Workbench runs the apps a project describes, on this machine. A
project describes them all in one `workbench.ts` at its root, with `app()` and
`workbench()` from this package, and default-exports the result. DevTools
imports that file in a child `node` started in the file's folder, and decodes
what it exports with the same `Definition` Schema.

`package.json` says how an App builds and starts, and `workbench.ts` how the
Apps connect: the commands to run, and the env and routes each App gets.
Nothing reaches an App any other way.

An App is given another's `url` or `port` only when every Way of that App
serves and it has one Instance in a worktree. The types refuse it otherwise,
and so does `Definition`. The words are in [CONTEXT.md](CONTEXT.md).

## Install

```sh
pnpm add -D @kestack/workbench effect
```

- `effect`: `Definition` is an Effect Schema.
- `playwright` and `playwright-core`, only for a project with Scenarios: a page in
  one is Playwright's. Take the exact version this package names.

## Exports

### `@kestack/workbench`

| Export       | What it does                                                                                                                                       |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app`        | Describes one App: the one Way it runs, or several `ways`, and its `instances`. One that always serves, with one Instance, has `.url` and `.port`. |
| `workbench`  | Names the Apps, alone or in a group, and gives back the Workbench's Definition as plain data, each Reference named.                                |
| `secret`     | A value the Workbench keeps for the project, given to a program in its `env` by name.                                                              |
| `Definition` | The Schema DevTools decodes a `workbench.ts` with; it refuses what could not run, such as a Reference no App can answer.                           |

`workbench` takes a second argument, `{ scenarios: { groups, prepare } }`: where
the Scenarios of each group of apps are, and the command that readies the copy
of the code for them, such as an install.

### `@kestack/workbench/scenario`

| Export         | What it does                                                                                             |
| -------------- | -------------------------------------------------------------------------------------------------------- |
| `scenario`     | Describes one walkthrough of the real apps, by its name and what it does with the Workbench it is given. |
| `ScenarioCall` | The Schema of what a Scenario may ask of whoever plays it.                                               |

## Usage

### Describe a project's apps

An auth that runs with a fake or a real Google, and a group of three: a cloud
that serves, a launcher with many Instances, and a site whose `/cloud` path the
cloud answers.

```ts
import { app, secret, workbench } from '@kestack/workbench';

const auth = app({
  ways: {
    fake: { folder: 'auth', command: 'pnpm start:fake', serves: true },
    google: {
      folder: 'auth',
      command: 'pnpm start',
      serves: true,
      address: 'auth.example.com',
      env: { GOOGLE_CLIENT_SECRET: secret('GOOGLE_CLIENT_SECRET') },
    },
  },
});

const cloud = app({
  folder: 'cloud',
  build: 'pnpm build',
  command: 'pnpm start',
  serves: true,
  env: { AUTH_URL: auth.url },
  data: { folder: '.data' },
});

const launcher = app({
  folder: 'launcher',
  build: 'pnpm build',
  command: 'pnpm start',
  env: { CLOUD_URL: cloud.url },
  data: { env: 'LAUNCHER_HOME' },
  instances: 'many-per-worktree',
});

const ui = app({
  folder: 'ui',
  build: 'pnpm build',
  staticSite: { files: 'dist', routes: { '/cloud': cloud.url } },
  env: { VITE_CLOUD_URL: '/cloud' },
});

export default workbench({ auth, connect: { cloud, launcher, ui } });
```

- Every `folder` is relative to `workbench.ts`, and `files` and
  `data: { folder }` to that `folder`.
- An App with one Way writes it directly. With `ways`, the first is the
  default, and an Instance runs one at a time.
- `env` is given to the build and to the command. A static site has only a
  build, so its env is baked into its files, and it can take no `secret`.
- DevTools also gives a command, never a build, the `KABUKI_DEVTOOLS_*` env
  with which
  [a Kabuki program connects to it](../kabuki/README.md#connect-a-program-to-devtools).
- `serves` gives a program an address, and the `PORT` to listen on.
  `serves: 'web-app'` says people open it too, so DevTools can open browsers
  for it. A static site always has an address and is always a web app. `address` fixes it, for a service that accepts only one;
  such a Way runs in one worktree at a time.
- `data` is what Delete removes: a folder the App writes itself, or one the
  Workbench makes and gives it in an env name. Many Instances need the second.
- An App's name and its group's are part of its address, so they are
  lowercase, such as `todo-list`.
- `cloud.url` becomes `{ _tag: 'Reference', app: 'connect/cloud', of: 'url' }`,
  so the default export is plain JSON.
- `launcher.url` does not type-check: the launcher has many Instances.

### Write a Scenario

A file in the folder of a group's Scenarios whose default export is one. No two
may share a file name. DevTools plays it in a copy of the code and keeps a
picture of every browser after each step.

```ts
export default workbench(
  { auth, connect: { cloud, launcher, ui } },
  { scenarios: { groups: { connect: { folder: 'scenarios' } } } },
);
```

```ts
import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';

export default scenario('Update the site', async (run) => {
  const [cloud, ui] = await run.start('connect/cloud', 'connect/ui');
  const page = await run.browser(ui);

  await run.step('Open it, and write a note', async () => {
    await page.goto(ui.address ?? '');
    await page.getByRole('textbox').fill('Water the plants');
  });
  await run.step('Publish a new one, and the note is still there', async () => {
    await run.edit('ui/src/title.ts', "'Notes'", "'My notes'");
    await run.start(ui);
    await expect(page.getByText('My notes')).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveValue('Water the plants');
  });
  expect(await cloud.log()).not.toContain('Error');
});
```

- `run.start` starts apps by their names, in order, and waits until each answers.
  One whose code changed is built first. Given one it started, it starts that
  one again.
- `run.stop` stops one and keeps its data; `run.data` is the folder it keeps it in.
- `run.browser` opens a browser with a sign-in of its own, and gives Playwright's
  `Page`. Open two to be two people.
- `run.edit` replaces one text in one file of the copy, never in your worktree.
- `run.step` names what is done next. A step that throws fails the Scenario.
- Files directly in a folder are Scenarios; what they share goes in a folder.

### Play a group's Scenarios together

Each Scenario starts from nothing, with the apps to itself. That is safe, and
slow. Say `together: true` beside a group's `folder` and all of them play at the
same time on one set of running apps, which stay up for the next play.

Such a Scenario:

- signs in as people of its own, made up each time, never as a fixed Ada;
- counts only what it made, since others are using the same apps;
- never edits code, and never stops an app.
