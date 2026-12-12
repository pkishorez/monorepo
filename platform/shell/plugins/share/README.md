# @kestack/plugin-share

Sharing as an Effect service: the system's share sheet on iOS, Android, macOS and browsers with Web Share, and copying where there is none.

## Big picture

People share in the apps they already use, so a page should hand words and
a link to the system's share sheet rather than build a button per service.
This package is one Effect service, `Share`, whose `support` says whether
there is a sheet here and carries the one method that fits. The page never
checks the platform itself.

`support` is one of two variants. `ShareSheet` has `share`, and says `via`
what: `iOS`, `Android`, `macOS` (the desktop app on a Mac) or `WebShare`
(a browser with the Web Share API). `CopyOnly` has `copy`, which puts the
link, or else the title and words, on the clipboard: Firefox, Chrome on
Linux, and the desktop app on Windows and Linux. Both fail with
`ShareError`; its `reason` is `Cancelled` when the person closed the sheet,
which is not a failure to show, and `Failed` otherwise. The app does not
learn which app the person picked.

The iOS and Android version is Capacitor's own `@capacitor/share`, which
the app installs; the web version is ours, and so is the desktop one, which
opens macOS's share menu from Electron's main process (`./desktop`). The
desktop shell of an app that depends on this package runs it, with nothing
to list, and only on macOS. Each platform's details are in
[docs/platforms.md](./docs/platforms.md).

Every package in `platform/shell/plugins/` has the same shape and rules:
[ADR 0018](../../../../docs/adr/0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md)
says why, [ADR 0020](../../../../docs/adr/0020-a-capability-says-what-it-can-do-here-as-its-own-tagged-union.md)
explains `support`, and [docs/plugins.md](../../../../docs/plugins.md)
shows the layout.
How this one is split, and where a change goes, is in
[docs/story.md](./docs/story.md).

## Install

```sh
pnpm add @kestack/plugin-share @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: registers the plugin, native in the apps and web in a
  browser.
- `@capacitor/share` (optional): the native version for the iOS and
  Android apps. Without it the apps answer `CopyOnly`.
- `@kestack/web-platform`: `plugin()` picks the version and `platform()`
  says where the page runs.
- `@kestack/desktop-shell` and `electron` (optional): for the macOS desktop
  half.
- `effect`: the service and its error are Effect values.

## Exports

### `@kestack/plugin-share`

| Export        | What it does                                                                                  |
| ------------- | --------------------------------------------------------------------------------------------- |
| `Share`       | The service: `support` is a share sheet with `share`, or `CopyOnly` with `copy`.              |
| `Share.layer` | Provides the service over the Share plugin: native in the apps, macOS's menu, or the browser. |
| `ShareError`  | The error `share` and `copy` fail with; `reason` is `Cancelled` or `Failed`.                  |

### `@kestack/plugin-share/desktop`

| Export    | What it does                                                                    |
| --------- | ------------------------------------------------------------------------------- |
| `default` | The macOS desktop version: opens the system's share menu from the main process. |

## Usage

### Share a link, or copy it

One button: the share sheet where there is one, the clipboard where there
is not, and nothing said when the person backs out. Adapted from
`apps/hybrid`'s Share page.

```ts
import { Share } from '@kestack/plugin-share';
import { Effect } from 'effect';

const shareNote = (url: string) =>
  Effect.gen(function* () {
    const support = yield* (yield* Share).support;
    const content = { title: 'Notes', text: 'Have a look at this.', url };
    if (support._tag === 'ShareSheet') {
      yield* support.share(content);
      return 'Shared' as const;
    }
    yield* support.copy(content);
    return 'Copied' as const; // tell the person the link is on the clipboard
  }).pipe(
    Effect.catchTag('ShareError', (error) =>
      error.reason === 'Cancelled'
        ? Effect.succeed('Cancelled' as const)
        : Effect.fail(error),
    ),
  );

Effect.runFork(
  shareNote('https://notes.example.app/n/1').pipe(Effect.provide(Share.layer)),
);
```

- `content` is any of a `title`, `text` and `url`. Words and links only;
  files are not covered.
- `copy` puts the `url` on the clipboard when there is one, else the title
  and text on two lines.
- `Shared` means the sheet closed without a cancel, not that anything was
  sent: on macOS the menu cannot tell either way.
