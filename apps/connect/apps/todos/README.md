# @kestack/connect-app-todos

What to do, kept on your own Computer: the first app for Connect

## Big picture

Todos is the first App in Connect, built only on
[@kestack/connect-sdk](../../connect/sdk/README.md). Its server keeps the todos in a
std-toolkit table in SQLite, in the data folder Connect gives it, and answers
a live `Todos` subscription, `AddTodo`, `UpdateTodo` and `DeleteTodo`, plain
RPC with no Kabuki. Its UI is a Kabuki app on web-platform that shows the todos
of every Computer the User chose in one list. Each Computer's rows are a
replica-toolkit Collection of their own, fed by that Computer's subscription
and kept on the device, so the list opens with no Computer reachable. A row
whose Computer is away is dimmed and cannot change.

`src/index.ts` is the door the Cloud UI's fake world imports: `server` and
`ui`, the two definitions, and `manifest`, what `app.json` says of it. What is
not done yet is in [docs/apps.md](../../docs/apps.md#the-connect-sdk-and-todos).

## Usage

### Build it

```sh
pnpm -F @kestack/connect-app-todos build
```

Writes `dist/app.json`, `dist/server.mjs` and `dist/ui.mjs`, the files Connect
installs on a Computer.

### Publish a new version

```sh
pnpm changeset
```

Name `@kestack/connect-app-todos` with a patch. Cloud's deploy then publishes
the new version to R2, unless it is not higher than the latest there or the
latest Connect does not fit its `needs`, as in
[docs/apps.md](../../docs/apps.md#3-how-an-app-is-published).

### Test it

```sh
pnpm -F @kestack/connect-app-todos test
```

Runs the handlers on a real client and server, the App's Stories, and its
Scenes on `src/fake.ts`: two Computers from
[`@kestack/connect-sdk/fake`](../../connect/sdk/README.md#test-an-app-without-connect),
each running the real Todos server.
