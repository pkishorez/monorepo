# @kestack/connect

Signs a Computer in, and keeps the Connect server on it up to date

## Big picture

The one part a User installs by hand, so it stays small and its contract never
breaks. `npx @kestack/connect` signs the Computer in and turns on a program in
the background. That program checks in with Cloud, and Cloud answers what to do:
run a Connect, stop it, or sign out. It tells Cloud only what Connect cannot:
why Connect is not running.

```
src/
├── main.ts                   runs the command that was typed
├── commands/                 what a person types
│   ├── connect/              signs in, then runs the Launcher here or in the background
│   ├── status/               says how Connect is doing
│   ├── stop/                 turns it off
│   ├── mcp/                  gives an AI the tools of the Apps
│   ├── background/           hidden: what the system itself runs
│   └── shared/
│       ├── which-launcher/   --env and --folder: its addresses, files and sign-in
│       └── run-launcher/     the Launcher on a real computer
├── launcher/                 the program that keeps running
│   ├── actor-launcher/       the sign-in, and which Connect to download and run
│   │   └── children/actor-connect/   that Connect: started, and kept running
│   ├── rpc/for-connect-server/       answers the Connect it started
│   └── services/connect-process/     starts Connect
├── services/cloud/           asks Cloud, for the commands and the Launcher
└── index.ts                  the Launcher without Node, for the Connect UI's fake world
```

What it keeps on a Computer, a folder for each User who signed in:

```
<folder>/
├── sign-in.db
├── status.json               what `status` tells
├── tools.json                where Connect answers an AI now, for `mcp`
├── downloads/                each Connect
└── users/<account ID>/
    ├── computer.json         this Computer's ID, for this User
    ├── connect.json          whether to run or stop, and which Connect
    ├── apps.json             which Apps, written by the Connect server
    └── apps/<app>/           its server, and its data
```

It is a Kabuki app with no screen, on
[`cli-platform`](../../../platform/cli-platform/README.md), which gives it its
folder, its downloads and its place in the background. Why it behaves as it
does is in [AGENTS.md](../AGENTS.md), and the words are in
[CONTEXT.md](../CONTEXT.md).

## Install

Nothing to install: `npx` runs it. It needs Node 24 or newer, on macOS or
Linux.

## Usage

### Run Connect on this computer

```sh
npx @kestack/connect
npx @kestack/connect status
npx @kestack/connect stop
```

- The first signs you in and keeps Connect running in the background, from now
  on and each time you log in. Run it again to update the Launcher.
- Just after you remove a Computer in Connect, its Launcher may not have
  heard yet. If it signs out after you ran the first, run it again.
- `status` says how Connect is doing, and `stop` turns it off.
- `--foreground` keeps it in this window instead, until Ctrl+C.
- `--env` picks another Connect, such as `staging`.
- `--folder <path>` runs one more Launcher, wholly separate, with its files in
  `<path>/<environment>/`. The other commands take it too.

### Let an AI use your Apps

```sh
claude mcp add connect -- npx @kestack/connect mcp
```

- Claude Code, or any AI that speaks MCP, then has the tools of every App that
  runs on this computer. It keeps them when Connect starts again.
- It takes `--env` and `--folder`, as the others do.

### Run it alone

```sh
pnpm -F @kestack/connect-world dev:fake
```

- Connect's [fake world](../world/README.md) runs this Launcher in the page, with
  Cloud and the Connect server, over a fake network. The sign-in, the computer's folder and
  downloads, and starting Connect are fakes.
- Its Scenes, in DevTools, play what can go wrong.

### Run it for real

Start `auth`, `connect/cloud-server`, `connect/cloud-ui` and `connect/launcher`
in DevTools' Workbench, as [Try it](../AGENTS.md#try-it) says.

- `dev` runs the source, and `build` then `start` the one file npm gets. Both
  stay in this window and take `CLOUD_URL` and `AUTH_URL`, with no default.
- Each `connect/launcher` in the Workbench is one more Computer, with files of
  its own in the folder `KESTACK_HOME` names.

### Try an update

```sh
pnpm -F "@kestack/connect^..." -F "@kestack/connect-cloud^..." build
UPGRADE_FROM=https://connect.kishore.app \
  pnpm -F @kestack/connect exec vitest run src/tests/upgrade.test.ts
```

- It runs this Launcher with what was built, updates it, and fails if a todo is
  lost or something restarts that did not change.
- `UPGRADE_FROM` starts it on what that address offers now, if it answers. Without
  it, the test only updates between builds made from this one.
