# @kestack/cli-platform

What every kestack program on a computer needs: its folder, downloads, a database, running in the background, and one instance at a time

## Big picture

A program on somebody's computer has to solve the same few things before its own work starts: where its files go, how to download something once, how to keep running after the terminal closes, and how not to run twice. This Package does them, so a program such as Connect's Launcher holds only its own work.

A program says who it is once, with `CliPlatform.layer({ app, environment })`, and gets five services. Everything they keep is in one folder, `~/.local/share/kestack/<app>/<environment>/` (`$XDG_DATA_HOME` is used when set, and `$KESTACK_HOME` in place of the whole `kestack` folder), for that User alone. Each environment, such as `production`, `staging` or `pr173`, has its own folder, its own background program and its own instance, so they run side by side. A program given a `folder` of its own runs beside them too. It works on macOS and Linux, not yet on Windows.

The root door holds the services' contracts and nothing from Node, and `./node` builds them for real, so a page can load the contracts and every Fake. The `database` Fake loads Node's SQLite only when a file is opened. Every service has a fake, for a program built on [`@kestack/kabuki`](../../foundation/kabuki/README.md). What each service promises, and how it keeps it on each system, is in [docs/services.md](./docs/services.md).

## Install

```sh
pnpm add @kestack/cli-platform @kestack/std-toolkit effect
```

- `effect`: every service is an Effect service.
- `@kestack/std-toolkit`: `Database` gives the driver its `SQLite.bind` takes.
- `@kestack/kabuki` (optional): `./fake` is made with its `Fake.make`.

It needs Node 24, and `tar` to unpack an archive.

## Exports

### `@kestack/cli-platform`

| Export                 | What it does                                                                                                                                                                                                                                                                                               |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Folder`               | `path` gives where a name is in the app's folder, the folders above it made; `directory` makes a folder there, `list` names what one holds and `remove` deletes one with all it holds; `json` is a small key-value file with a Schema and defaults, whose `set` changes only the keys given.               |
| `FolderFailed`         | Error when a name is outside the folder, a value does not fit its Schema, or the disk refuses.                                                                                                                                                                                                             |
| `Downloads`            | `get` gives a file exactly as downloaded and `getUnpacked` the folder an archive held, each downloaded once; `getAt` puts a file at a name in the app's folder, checked before it takes that name; `list` says what is kept, `cleanUp` deletes what was unused for a while, and `sha256` reads any file's. |
| `DownloadFailed`       | Error with a `reason`: `not-asked-right`, `not-downloaded`, `wrong-sha256`, `not-unpacked` or `disk`.                                                                                                                                                                                                      |
| `Database`             | `open` opens a SQLite file in the app's folder, as `SQLite.bind` takes it, until the Scope closes.                                                                                                                                                                                                         |
| `DatabaseFailed`       | Error when the file cannot be opened.                                                                                                                                                                                                                                                                      |
| `Background`           | `turnOn` runs a program in the background from now on, or updates the one there; `turnOff` stops it; `status` is `off`, `running` or `stopped`.                                                                                                                                                            |
| `BackgroundFailed`     | Error saying what could not be done and why.                                                                                                                                                                                                                                                               |
| `SingleInstance`       | `claim` makes this program the one running, until the Scope closes or it dies.                                                                                                                                                                                                                             |
| `AlreadyRunning`       | Error when another instance is running.                                                                                                                                                                                                                                                                    |
| `SingleInstanceFailed` | Error when that could not be told.                                                                                                                                                                                                                                                                         |
| `Processes`            | `start` runs a JavaScript file on this Node with the environment given, until the Scope closes; its `ended` gives the last lines it printed. `freePort` finds a port nobody uses on `host`.                                                                                                                |

### `@kestack/cli-platform/node`

| Export              | What it does                                                                                                                                                         |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CliPlatform.layer` | Gives every service above, for one `app` in one `environment`, `production` unless given. A `folder` keeps everything in that folder instead, as a separate program. |

### `@kestack/cli-platform/fake`

| Export        | What it does                                                                                                                                                    |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cliPlatform` | Every Fake, in the order a FakeWorld needs: `network`, `folder`, `downloads`, `database`, `background` and `singleInstance`, before the app's own.              |
| `Network`     | The internet of a FakeWorld: an app's own Fake asks its `online`, so one control takes it from all of them.                                                     |
| `processes`   | A Fake of `Processes` that runs an Effect for each program name it is given. `Crash`, `BreakEveryStart` and `HoldAnswers` reach what is hard to reach for real. |
| `processes`   | A Fake of `Processes` that runs an Effect for each program name it is given. `Crash`, `BreakEveryStart` and `HoldAnswers` reach what is hard to reach for real. |

## Usage

### Keep a program running

The command a User runs turns the background program on. Running it again is how it is updated.

```ts
const command = Effect.gen(function* () {
  const background = yield* Background;
  const turned = yield* background.turnOn({ file: 'launcher.mjs' });
  yield* Effect.log(
    {
      started: 'It is running, and starts by itself when you log in.',
      updated: 'It is updated.',
      'already-running': 'It is already running, all good.',
    }[turned],
  );
});

NodeRuntime.runMain(
  Effect.provide(command, CliPlatform.layer({ app: 'connect' })),
);
```

- The program is copied into the app's folder, so the file given may be deleted.
- It runs on a Node of its own, downloaded the first time, so removing or updating the User's Node does not stop it.
- A crash starts it again. Ending by itself, with no error, does not.

### Download something once and run it

The background program claims its place, then gets what it needs.

```ts
const program = Effect.gen(function* () {
  yield* (yield* SingleInstance).claim;
  const unpacked = yield* (yield* Downloads).getUnpacked({
    name: 'cloudflared-2026.10.3',
    url: CLOUDFLARED.url,
    sha256: CLOUDFLARED.sha256,
  });
  const settings = (yield* Folder).json('settings.json', {
    schema: Schema.Struct({ connect: Schema.NullOr(Schema.String) }),
    default: { connect: null },
  });
  yield* settings.set({ connect: '1.4' });
});
```

- The SHA-256 decides what is the same download, never the name or the address.
- Nothing that fails its SHA-256 is kept, or unpacked.

### Fake the whole computer

```ts
const world = FakeWorld.make([...cliPlatform, cloud], { scenes });
```

- `GoOffline` on `network` stops downloads, turning on a background program for the first time, and every Fake of the app that asks `Network`.
- `RestartComputer` on `background`, `DamageFile` on `folder` and `HoldDownloads` on `downloads` reach what is hard to reach for real.
