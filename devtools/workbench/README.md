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

`workbench` takes a second argument, `{ scenarios }`: the file that lists the
Scenarios of each group of apps, by the group's name.

### `@kestack/workbench/scenario`

| Export         | What it does                                                                                             |
| -------------- | -------------------------------------------------------------------------------------------------------- |
| `scenario`     | Describes one walkthrough of the real apps, by its name and what it does with the Workbench it is given. |
| `setup`        | Describes what several Scenarios do first. It is played once, and what it returns goes to each.          |
| `Sections`     | The type of the file that lists a group's Scenarios, in Sections a person reads one after another.       |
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
- Its port, its address and its `data` folder are given to the command, never to
  the build: many Instances share one.
- `serves` gives a program an address, and the `PORT` to listen on.
  `serves: 'web-app'` says people open it too, so DevTools can open browsers
  for it. A static site always has an address and is always a web app. `address` fixes it, for a service that accepts only one;
  such a Way runs in one worktree at a time.
- `about` is one sentence on what an App is, shown with it in DevTools.
- `onlyForTests: true` is for an App that only the Scenarios of its group use, such
  as a copy they may break. It is listed under the group's tests, and starting the
  group leaves it out.
- `data` is what Delete removes: a folder the App writes itself, or one the
  Workbench makes and gives it in an env name. Many Instances need the second.
- An App's name and its group's are part of its address, so they are
  lowercase, such as `todo-list`.
- `cloud.url` becomes `{ _tag: 'Reference', app: 'connect/cloud', of: 'url' }`,
  so the default export is plain JSON.
- `launcher.url` does not type-check: the launcher has many Instances.

### Write a Scenario

A file whose default export is one, listed in the group's file in the Section it
belongs to. No two in a group may share an id. DevTools plays it on the running apps of the worktree and
keeps a picture of every browser after each step.

```ts
export default workbench(
  { auth, connect: { cloud, launcher, ui } },
  { scenarios: { connect: 'scenarios/index.ts' } },
);
```

```ts
import type { Sections } from '@kestack/workbench/scenario';
import writeANote from './write-a-note.ts';

export default {
  starting: {
    name: 'Getting started',
    about: 'From nothing to a first note.',
    scenarios: { 'write-a-note': writeANote },
  },
} satisfies Sections;
```

```ts
import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';

export default scenario(
  {
    name: 'Write a note',
    about: 'A note is still there when you come back to it.',
  },
  async (run) => {
    const [cloud, ui] = await run.start('connect/cloud', 'connect/ui');
    const page = await run.browser(ui);

    await run.step('Open it, and write a note', async () => {
      await page.goto(ui.address ?? '');
      await page.getByRole('textbox').fill('Water the plants');
    });
    await run.step('Open it again, and the note is still there', async () => {
      await page.reload();
      await expect(page.getByRole('textbox')).toHaveValue('Water the plants');
    });
    expect(await cloud.log()).not.toContain('Error');
  },
);
```

- `run.start` names the apps it needs, in order, and waits until each answers. One
  that already runs this code is left as it is. Of an app with many Instances it
  adds one of its own. Given one it started, it starts that one again. What it
  started goes when no Scenario needs it any more.
- `one.log()` is what an Instance printed, and `one.printed(/open (\S+)/)` waits until
  it prints that, and gives back its first group.
- `run.stop` stops an Instance the Scenario added, and refuses any other.
  `run.data` is the folder one keeps its data in.
- `run.browser` opens a browser with nothing stored and a sign-in of its own, and
  gives Playwright's `Page`. Open two to be two people, and name each, such as
  `run.browser(ui, { name: 'Phone', kind: 'Safari' })`: its pictures say whose
  they are. `kind` is `Chrome`, of a computer, or `Safari`, of an iPhone. Safari
  blocks a plain `http://127.0.0.1` address from an `https` page.
- `run.step` names what is done next. A step that throws fails the Scenario.

Name it by what happens to a person, and say in `about` what it proves, so that who
reads the list knows what holds without opening the code.

Several play at the same time, on the apps a person may be using too. So
each one signs in as people made up for that play, never as a fixed Ada, and
counts only what it made.

### Share what Scenarios do first

A `setup` is played once for every Scenario after it, and may be after another.

```ts
import { scenario, setup } from '@kestack/workbench/scenario';

const appsRunning = setup(
  { id: 'apps-running', name: 'Start the apps' },
  async (run) => ({ ui: await run.start('connect/ui') }),
);

const signedUp = setup(
  { id: 'signed-up', name: 'Someone signs up', after: appsRunning },
  async (run, { ui }) => ({ ui, person: await signUp(await run.browser(ui)) }),
);

export default scenario(
  { name: 'Write a note', about: 'It is kept.', after: signedUp },
  async (run, { ui, person }) => {
    const page = await run.browser(ui);
  },
);
```

- It returns plain data and the apps it started. Its browsers close as it ends, so
  each Scenario opens its own.
- `isAlone: true` on a Scenario plays its Setups for it alone. Use it for one that
  changes what they made, such as by signing out everywhere.
