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
[DESIGN.md](DESIGN.md), and how its places have addresses in
[docs/addresses.md](../../docs/addresses.md).

```
src/
├── connect-ui.tsx             starts here: exports the one function the Cloud UI calls
├── actor-connect-ui/          opens, then knows the accounts and the Computers
│   ├── capabilities/microphone/   the one Microphone; whoever talks asks it
│   └── children/
│       ├── actor-connections/     a connection to each online Computer; reads Cloud again while one is missing
│       ├── actor-files/           the files Apps keep on this device; deletes what an App or a Computer that is gone left here
│       └── actor-tabs/            the screens: Computers, the Assistant, and each open App
│           └── children/actor-composer/   one for each chat and the new one: talking, typing, what the chat uses
├── rpc/for-app-ui/            answers what an App's UI asks
├── services/
│   ├── cloud-ui/                  asks the page
│   ├── cloud/                     asks Cloud, through the page
│   ├── connect-server/            asks a Computer
│   ├── app-code/                  each App's UI, kept on this device
│   ├── app-frames/                draws an App in its sandboxed frame
│   ├── app-storage/               each App's rows, apart from every other's
│   ├── address/                   the browser's address, Back and Forward
│   ├── pointer/                   a finger or a mouse
│   └── …                          haptics, the voice, and what of the screen the phone covers
└── replica/                   the Computers, the Apps and every change to them
```

Composers sit beside the Assistant, not inside it, as they keep their words and the
Microphone while the User is at another Computer or in an App. So Tabs has four Children.

The words are in [CONTEXT.md](../../CONTEXT.md), and the rules in
[AGENTS.md](../../AGENTS.md).

## Usage

### Run it alone

```sh
pnpm -F @kestack/connect-ui dev:fake
```

Opens signed in as Ada, on one Computer. These screens, a real Launcher and a real
Connect server run in one page. Cloud, the page around Connect and the Apps are
pretended, with no port between them: tests cover that.

- `src/world.ts` puts the Fakes of `src/fakes/`, and the Flows together.
- Its [Flows](../../../../foundation/kabuki/docs/flows.md) are in each Actor's `flows/`,
  and the root's joins them.
- `pnpm test` plays every one in Chrome, at phone and desktop size, and keeps a
  picture of each in `fake/dist/flows/pictures/`.
- `pnpm exec vitest run src/tests/flows.test.ts -t "Several chats"` plays one group.

### Run it for real

Start `auth`, `connect/cloud-server`, `connect/cloud-ui` and `connect/launcher`
in DevTools' Workbench, as [Try it](../../AGENTS.md#try-it) says.

- After a change, start `connect/cloud-server` again: it builds this file and
  offers it. Then press the title **Connect** and **Check for updates**. Connect is
  updated there, and an App from its own tab or tile.
