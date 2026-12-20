# @kestack/plugin-live-status

Ongoing status outside the app: one Effect service over Dynamic Island and Lock Screen Live Activities on iOS (with local-notification fallback), Live Updates and ongoing notifications on Android, a floating pill on desktop, and a reactive stream on the web.

## Big picture

Downloads, active agent threads, focus timers, and multi-step jobs keep running after a person leaves the app. Each platform has a different surface for ongoing work: Dynamic Island and Lock Screen Live Activities on iOS, Live Updates and persistent ongoing notifications on Android, a floating pill and dock bar on desktop, and an in-app stream on the web.

This package puts one `LiveStatus` Effect service over all of them. App code describes ongoing work with four generic shapes (`progress`, `status`, `timer`, and `list`) plus an optional `group` key so multiple related tasks fold into one clean summary card when slot limits apply. On older iPhones or when Live Activities are turned off, iOS automatically falls back to local notifications on completion and failure. Sibling plugins such as [`@kestack/plugin-background-download`](../background-download) drive it natively so status stays accurate even while JavaScript is suspended.

How each platform behaves is in [docs/platforms.md](./docs/platforms.md), and how the package is organized is in [docs/story.md](./docs/story.md).

## Install

```sh
pnpm add @kestack/plugin-live-status @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: runs the native version on iOS and Android, and the web plugin class in browsers.
- `@kestack/web-platform`: picks the right implementation for the current shell.
- `@kestack/desktop-platform` and `electron` (optional): for the desktop floating pill and dock progress bar.
- `effect`: the service, errors, and change stream are Effect values.

## Exports

### `@kestack/plugin-live-status`

| Export                 | What it does                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `LiveStatus`           | The service: read `support`, `setTheme`, `upsert` or `end` ongoing statuses, `list` active entries, and watch `changes`. |
| `LiveStatus.layer`     | Provides the service over the platform's LiveStatus implementation and mirrors `<html data-ui-theme>` automatically.     |
| `LiveStatusError`      | The tagged error failed calls return (`Denied` or `Failed`).                                                             |
| `LiveStatusViaSchema`  | Schema of the active live surface (`LiveActivity`, `AndroidLiveUpdate`, `AndroidOngoing`, `DeskIsland`, `InApp`).        |
| `FallbackReasonSchema` | Schema of why a platform fell back (`IosTooOld`, `ActivitiesTurnedOff`, `NotificationsDenied`).                          |
| `LIVE_STATUS_THEMES`   | Palette definitions for all five Web Platform themes (`light`, `dark`, `paper`, `midnight`, `forest`).                   |
| `themeByName`          | Resolves a theme name to its `LiveStatusTheme` palette, defaulting to `dark`.                                            |
| `foldGroups`           | Folds entries sharing a `group` key into a single summary `list` entry when more than one is active.                     |
| `formatBodySummary`    | Formats a concise one-line summary for any `LiveStatusEntry`.                                                            |
| `formatBytes`          | Formats byte counts into human-readable units.                                                                           |
| `progressRatio`        | Clamps a progress pair into a `0..1` ratio or `null` when indeterminate.                                                 |

### `@kestack/plugin-live-status/desktop`

| Export       | What it does                                                          |
| ------------ | --------------------------------------------------------------------- |
| `default`    | The desktop half run by the desktop shell in Electron's main process. |
| `islandPage` | Renders the HTML for a single floating pill entry.                    |

## Usage

### Show ongoing download or thread status

Upsert any ongoing item by id and end it when finished. Grouping related items under one `group` folds them into a single Lock Screen / Dynamic Island summary card automatically.

```ts
import { Effect } from 'effect';
import { LiveStatus } from '@kestack/plugin-live-status';

const run = Effect.gen(function* () {
  const status = yield* LiveStatus;
  const support = yield* status.support;
  if (support._tag === 'NeedsPermission') yield* support.request;

  yield* status.upsert({
    id: 'threads:active',
    title: 'Agent Threads',
    subtitle: '1 waiting for approval',
    state: 'active',
    body: {
      kind: 'status',
      badge: '3 active',
      lines: ['Refactor OPFS', 'Fix iOS sync'],
    },
  });

  yield* status.end({
    id: 'threads:active',
    subtitle: 'All threads finished',
    state: 'done',
    dismissAfterMs: 4_000,
  });
});

Effect.runPromise(run.pipe(Effect.provide(LiveStatus.layer)));
```

- `upsert` creates or updates an entry in place without buzzing on every tick.
- `end` removes the entry immediately, or lingers briefly as `done` / `failed` when `dismissAfterMs` is set.
- On iOS without Dynamic Island or with Live Activities turned off, completion and failure automatically fall back to local notifications.
