# @kestack/workbench

The workbench.ts a project writes for DevTools' Workbench: its apps, how each is built and run, the env each is given and its instances

## Big picture

DevTools' Workbench runs the apps a project describes, on this machine. A
project describes them in a `workbench.ts`, with `app()` and `workbench()`
from this package, and default-exports the result. DevTools imports that
file in a child `node` started in the file's folder, and decodes what it
exports with the same `Definition` Schema.

`package.json` says how an App builds and starts, and `workbench.ts` how the
Apps connect: the commands to run, and the env and routes each App gets.
Nothing reaches an App any other way.

An App is given another's `url` or `port` only when that App serves and has a
single Instance: an App with many Instances has no one address. The types
refuse it, and so does `Definition`. The words are in
[CONTEXT.md](CONTEXT.md).

## Install

```sh
pnpm add -D @kestack/workbench effect
```

- `effect`: `Definition` is an Effect Schema.

## Exports

### `@kestack/workbench`

| Export       | What it does                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app`        | Describes one App, a program (`run`) or files (`staticSite`), with its `env` and `instances`; one that serves with one Instance has `.url` and `.port`. |
| `workbench`  | Names the Apps and gives back the Workbench's Definition as plain data, each Reference named.                                                           |
| `Definition` | The Schema DevTools decodes a `workbench.ts` with, and refuses a Reference no App can answer.                                                           |

## Usage

### Describe a project's apps

A cloud that serves, a launcher with many Instances, and a site whose
`/cloud` path the cloud answers.

```ts
import { app, workbench } from '@kestack/workbench';

const cloud = app({
  run: {
    folder: 'cloud',
    build: 'pnpm build',
    command: 'pnpm start',
    serves: true,
  },
});

const launcher = app({
  run: { folder: 'launcher', build: 'pnpm build', command: 'pnpm start' },
  env: { CLOUD_URL: cloud.url },
  instances: { many: { state: 'KESTACK_HOME' } },
});

const ui = app({
  staticSite: {
    folder: 'ui',
    build: 'pnpm build',
    files: 'dist',
    routes: { '/cloud': cloud.url },
  },
  env: { VITE_CLOUD_URL: '/cloud' },
});

export default workbench({ cloud, launcher, ui });
```

- `folder` is relative to `workbench.ts`, and `files` to `folder`.
- `env` is given to the build and to the command. A static site has only a
  build, so its env is baked into its files.
- `serves` gives a program an address, and the `PORT` to listen on. A static
  site always has one.
- A site that calls the cloud's own address has no `routes` and
  `env: { VITE_CLOUD_URL: cloud.url }`.
- `cloud.url` becomes `{ _tag: 'Reference', app: 'cloud', of: 'url' }`, so
  the default export is plain JSON.
- `launcher.url` does not type-check: the launcher has many Instances.
