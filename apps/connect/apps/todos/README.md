# @kestack/connect-app-todos

What to do, kept on your own Computer: the first app for Connect

## Big picture

Todos is the first App in Connect, built only on
[@kestack/connect-sdk](../../connect/sdk/README.md). Its server keeps the todos in a
std-toolkit table in SQLite, in the data folder Connect gives it, and answers
the `Todos` collection, `AddTodo`, `UpdateTodo` and `DeleteTodo`, for its UI and
for an AI, with no Kabuki. Its UI is a Kabuki app on web-platform that shows the todos
of every Computer the User chose in one list. Each Computer's rows are a
replica-toolkit Collection of their own, fed by that Computer's subscription
and kept on the device, so the list opens with no Computer reachable. A todo
added, changed or deleted while its Computer is away is dimmed, says “In queue”, and is
sent once the Computer is back. One that was refused says why, and can be tried again.

In a chat, its cards are drawn by `src/app-cards.tsx`, so a todo is ticked right there.

What is
not done yet is in [docs/apps.md](../../docs/apps.md#the-connect-sdk-and-todos).

## Usage

### On its own

```sh
pnpm -F @kestack/connect-app-todos dev:fake
```

Todos's own UI and server, real and in one page, with Kabuki DevTools over them.
Connect is a Fake: two Computers, Ada-MacBook and Ada-Mini, that can go away and come
back.

- `src/world.ts` joins the Fakes in `src/fakes/` and the
  [Flows](../../../../foundation/kabuki/docs/flows.md).
- `pnpm test` plays every Flow in Chrome, and keeps a picture of each in
  `fake/dist/flows/pictures`.

### Build it

```sh
pnpm -F "@kestack/connect-app-todos..." build
```

Builds the SDK and what else it uses, then writes `dist/app.json`,
`dist/server.mjs` and `dist/ui.mjs`, the files Connect installs on a Computer.

### Test it

```sh
pnpm -F @kestack/connect-app-todos test
```

Runs the handlers on a real client and server, the App's Stories, and its Flows in
Chrome.
