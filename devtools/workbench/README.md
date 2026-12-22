# @kestack/workbench

The workbench.ts a project writes for DevTools' Workbench: its apps, how each is built and run, the env each takes and its instances

## Big picture

DevTools' Workbench runs the apps a project describes, on this machine. A
project describes them in a `workbench.ts`, with `app()` and `workbench()`
from this package, and default-exports the result. DevTools imports that
file in a child `node` started in the file's folder, and decodes what it
exports with the same `Definition` Schema.

An App takes another's `url` or `port` only when that App serves and has a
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

| Export       | What it does                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------------ |
| `app`        | Describes one App: `run`, `takes` and `instances`; one that serves with one Instance has `.url` and `.port`. |
| `workbench`  | Names the Apps and gives back the Workbench's Definition as plain data, each Reference named.                |
| `Definition` | The Schema DevTools decodes a `workbench.ts` with, and refuses a Reference no App can answer.                |

## Usage

### Describe a project's apps

A cloud that serves, and a launcher with many Instances that takes the
cloud's URL. Each launcher Instance gets its own state folder in
`KESTACK_HOME`.

```ts
import { app, workbench } from '@kestack/workbench';

const cloud = app({
  run: { folder: 'cloud', command: 'pnpm dev', serves: true },
});

const launcher = app({
  run: {
    folder: 'launcher',
    build: 'pnpm build',
    command: 'tsx src/main.ts --env local --foreground',
    serves: true,
  },
  takes: { CLOUD_URL: cloud.url },
  instances: { many: { state: 'KESTACK_HOME' } },
});

export default workbench({ cloud, launcher });
```

- `folder` is relative to `workbench.ts`.
- `cloud.url` becomes `{ _tag: 'Reference', app: 'cloud', of: 'url' }`, so
  the default export is plain JSON.
- `launcher.url` does not type-check: the launcher has many Instances.
