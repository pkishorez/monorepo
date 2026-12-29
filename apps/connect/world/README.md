# @kestack/connect-world

All of Connect in one page, over a fake outside world, and the Scenes that play it

## Big picture

Some moments are hard to cause for real: Cloud goes away, a disk is full, a
download stops half way, an update is broken. This package causes them. It runs
the real Cloud, Launcher, Connect server, Cloud UI and Connect UI in one page,
and fakes only what is around them, so nothing has to run and nothing is waited
for.

What works for real, with real files, downloads and updates, is proven by the
[Scenarios](../scenarios/README.md) instead. Which test goes where is in
[AGENTS.md](../AGENTS.md#tests).

```
src/
├── world.ts      every part, wired to the Fakes
├── fakes/        the four a person controls, over the small ones in parts/
├── page/         how the Connect UI and its Apps are drawn, and Notes, an App that tries everything an App may ask
├── scenes/       the Scenes
├── main.tsx      Connect, with its Fakes in DevTools
└── scene.tsx     a page for each Scene
```

| Fake            | What it can do                                                                                                                                      |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sign-in**     | sign in as someone, wait for an answer, be closed                                                                                                   |
| **Cloud**       | go away, slow down, publish Connect, Todos or Notes again, or a Connect that cannot open                                                            |
| **Computers**   | sign in, go offline, slow down, hold or damage a download, crash an App, change or break the code of Habits, an App in a folder, and hold its build |
| **This device** | go offline, hold or break downloads, be full, refuse to delete, open a link, press Back or Forward, show a home bar                                 |

The words are in [CONTEXT.md](../CONTEXT.md), and the rules in
[AGENTS.md](../AGENTS.md).

## Usage

### Play the Scenes

```sh
pnpm -F @kestack/connect-world test
```

- It builds the page once and plays every Scene that no other goes on from, in
  Chrome, several at a time. Playing one plays all before it, so each Scene is
  checked. A failure names the Scene that broke.
- A picture of how each ended is in `dist/pictures/`.
- One Scene alone: `-t` with a part of its id.

### Use the fake world yourself

```sh
pnpm -F @kestack/connect-world dev:fake
```

- Open it with DevTools running: the Fakes and their buttons are there, and
  every Scene.
- `/scene.html` lists every Scene as a link, and plays the one you open.

### Write a Scene

- A Scene only clicks, types, looks, or changes a Fake. It never sends a
  Message to an Actor.
- It checks the screen. A Fake's state is checked only for what the screen
  cannot show, such as files left on this device.
