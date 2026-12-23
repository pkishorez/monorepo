# @kestack/connect-app-todos

What to do, kept on your own Computer: the first app for Connect

## Big picture

Todos is the first App in Connect, built only on
[@kestack/connect-sdk](../../connect/sdk/README.md). Its server keeps the todos in a
std-toolkit table in SQLite, in the data folder Connect gives it, and answers
a live `Todos` subscription, `AddTodo`, `UpdateTodo` and `DeleteTodo`. Its UI
is a Kabuki app on web-platform that reads the todos through a replica-toolkit
Collection fed by that subscription, and writes each change as an optimistic
mutation.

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

Runs the handlers on a real client and server, and the App's Stories.
