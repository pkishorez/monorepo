# @kestack/connect-ui

Connect's screens: your Computers, your Apps, and each App inside it

## Big picture

Half of Connect; [`connect/server`](../server/README.md) is the other, and both
are in one release. It is one file, `dist/connect-ui.mjs`, which the
[Cloud UI](../../cloud/ui/README.md) downloads and runs once someone is signed
in. So these screens change only when the User updates, together with the
Connect server they talk to.

It asks the Cloud UI for what only the page can do, over the MessagePort it is
handed: its calls to Cloud leave from there, signed. Everything else it does
itself: updates, downloads, rows and files on this device, Back and haptics. It
talks to each Computer directly, over a WebSocket, but only to one
that runs its own release's Connect server. How it is designed is in
[DESIGN.md](DESIGN.md).

```
src/
├── connect-ui.tsx             starts here: exports the one function the Cloud UI calls
├── actor-connect-ui/          opens, then knows the accounts and the Computers
│   └── children/
│       ├── actor-connections/     a connection to each online Computer; reads Cloud again while one is missing
│       ├── actor-files/           the files Apps keep on this device; deletes what an App or a Computer that is gone left here
│       └── actor-tabs/            the screens: Computers, and each open App
├── rpc/for-app-ui/            answers what an App's UI asks
├── services/
│   ├── cloud-ui/                  asks the page
│   ├── cloud/                     asks Cloud, through the page
│   ├── connect-server/            asks a Computer
│   ├── app-code/                  each App's UI, kept on this device
│   ├── app-frames/                draws an App in its sandboxed frame
│   ├── app-storage/               each App's rows, apart from every other's
│   └── …                          Back, haptics, and what of the screen the phone covers
├── replica/                   the Computers, the Apps and every change to them
└── world.ts                   the fake world, for `dev:fake` and the Scenes
```

The words are in [CONTEXT.md](../../CONTEXT.md), and the rules in
[AGENTS.md](../../AGENTS.md).

## Usage

### Run it alone

```sh
pnpm -F @kestack/connect-ui dev:fake
```

- It needs nothing running: the real Cloud, a real Launcher and Connect server
  on each Computer, and the Cloud UI's own side of the page, all run in the
  page over a fake network. Only the computers around them are fake.
- Ada is signed in, and so is her MacBook. There are two Computers, each a Machine of the fake world:
  `ada-macbook` (Launcher `10.0.0.2`, Connect `10.0.0.3`) and `ada-mini`
  (`10.0.0.4`, `10.0.0.5`). Each one's Fakes are named for it, such as
  `ada-mini.signIn`, whose `SignInElsewhere` signs Ada in on that Computer.
- Cloud offers two Apps: Todos, and Notes, which has a button for everything
  Connect offers an App. `published`'s `PublishConnect`, `PublishTodos` and
  `PublishNotes` each offer a newer release, shown on **Reload**.
- `Cut`, `Restore`, `HoldAnswers` and `LetAnswersGo` on `net` take `cloud.test`
  or an address above; `Crash` and `BreakEveryStart` are on each Computer's
  `connectProcess`.

### Run it for real

Start `auth`, `connect/cloud-server`, `connect/cloud-ui` and `connect/launcher`
in DevTools' Workbench, as [Try it](../../AGENTS.md#try-it) says.

- After a change, start `connect/cloud-server` again: it builds this file and
  offers it. Then press **Reload** and **Update**.
