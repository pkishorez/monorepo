# @kestack/connect-server

Connect on a Computer: runs each app's server, and answers the Connect UI

## Big picture

Half of Connect; [`connect/ui`](../ui/README.md) is the other, and both are in
one release. An App for it is built with [`connect/sdk`](../sdk/README.md). It is a Kabuki app with no screen: its root Actor asks Cloud and the
Launcher, and runs the Apps Cloud wants on this Computer. `src/rpc/` answers
the Connect UI and each App's server, and `src/http/` forwards an App's UI to
its server and gives an AI the Apps' tools.

```
src/
├── actor-server/        Starting → Connecting → Online, or Outdated, or Stopping
│   └── children/
│       └── actor-apps/  Recovering → Watching: which Apps Cloud wants, and the data left behind
│           └── children/
│               ├── actor-app/        one App: Downloading → Starting → Running → Crashed
│               └── actor-local-app/  one App from a folder: Recovering → Resting → Building; actor-app runs what it built
├── rpc/
│   ├── for-connect-ui/  a file for each: Apps, Chats, Uploads, Folders, Cloud and the rest
│   └── for-app-server/  Setup.Watch and Crash.Report, guarded by each App's pass
├── http/
│   ├── for-ai/          /mcp, with the Computer's key: the tools of every App that runs, each call passed on
│   ├── for-agent/       /mcp/chats/<chat>, with that chat's key: the tools of its Apps, on every Computer, and Connect's own
│   ├── for-connect-ui/  /local-apps/<id>/<sha256>.mjs: a Local App's screens, by the SHA-256 of the build in use; /files/<signed>: a file a chat shows
│   └── for-app-ui/      /apps/<id>/* forwarded to the App's own port, HTTP and WebSocket
├── services/
│   ├── app-files/       apps/<id>/<sha256>/ for each build, and apps/<id>/data/ beside them
│   ├── disk/            reads and writes files, following no link
│   ├── upload-files/    the files of messages: uploads/waiting/<file>/, then uploads/chats/<chat>/<file>/
│   ├── shown-files/     finds what a chat shows, and gives it an address that ends
│   ├── folders/         lists folders, and says which hold an App
│   ├── local-apps/      lists what is in sources/, makes a new App there, and builds one from its folder
│   ├── app-keys/        each start's pass and key, made from a secret of this run
│   ├── app-tools/       lists an App's tools, and calls one
│   ├── cloud/           tells Cloud how to reach this Computer, and asks which Apps to run
│   ├── forwarding/      an App's HTTP and WebSockets: raw bytes on Node, message by message on the fake net
│   ├── launcher/        gets the setup, and asks the Launcher to check with Cloud
│   └── tunnel/          the free Cloudflare tunnel, through cloudflared; portless in the Workbench
├── tests/               the server's handlers and one App, end to end
└── main.ts              gets its setup from the Launcher, then runs the Actor
```

It starts with only the Launcher's address and a key. With them it asks the
Launcher for the rest, and stops at once if it cannot: the Launcher then starts
it again. It meets Cloud and the Launcher, opens a tunnel to its own port, and
tells Cloud the address once cloudflared is connected, with a key made fresh on
each start. cloudflared is downloaded once, pinned to one version by its
SHA-256; what it and the system do is in [docs/tunnel.md](docs/tunnel.md).

Once Cloud knows the Computer, it asks Cloud which Apps to run: at start,
every five minutes, and when the Connect UI calls `Cloud.Check`. Each build of an App
is kept in `apps/<id>/<sha256>/`, its `server.mjs` downloaded beside a
temporary name and renamed only once its SHA-256 is checked. A build no
longer wanted is deleted at once, an updated App's old one once the new one
runs; `apps/<id>/data/` stays until `AppData.Delete`. A stopped App keeps its files
and has no program. A Local App is built into the same place instead of
downloaded, with `builds.json` beside it; how is in
[docs/apps.md](../../docs/apps.md#9-an-app-from-a-folder). An App's next start, and `AppData.Delete`, wait until its last
program has ended, so two never use the same data. Each App is started through
cli-platform's `Processes` with `node` and only two variables: `CONNECT_URL`, this server's own address, and `APP_PASS`, which
names that one start. The App's server subscribes to `Setup.Watch` with its pass,
and gets its port, its key and its data folder; the App is Running from then
on. The Connect key never reaches an App: an App's pass and key are made from
a secret Connect makes at each start, so no Actor holds either, and an App
that ends is started again, ever more slowly. `for-app-server` is on the same
port as the Connect UI's calls, guarded by the pass instead of the key. An
App's UI reaches its server at `/apps/<id>/`, which Connect forwards to the
App's port without the prefix, adding `x-forwarded-prefix`; the App checks
its own key. What is not done yet is in
[docs/apps.md](../../docs/apps.md#the-connect-server). The words are in
[CONTEXT.md](../../CONTEXT.md), and the rules in [AGENTS.md](../../AGENTS.md).

## Usage

### Run it alone

```sh
pnpm -F @kestack/connect-ui dev:fake
```

- The [Connect UI](../ui/README.md#run-it-alone) runs this Connect server in its
  page, started by the Launcher, over a fake network. Its tunnel is the local one.
- `runServer`, from this package, is the whole program without Node, so the
  page runs it as a computer would. `@kestack/connect-server/fake` gives
  `relayForwardingLayer`, which reaches an App's server over the fake net;
  cli-platform's `processes` Fake runs that server as a program in the page.
- Files work there too. The `disk` Fake is a disk in memory with four files on it,
  `~/Pictures/garden.png`, `~/Movies/waves.mp4`, `~/Documents/lease.pdf` and
  `~/Documents/notes.txt`, and its `Fill` and `Free` fill it and make room. The
  `uploadFiles` Fake keeps what is uploaded on that disk; `HoldParts`, `LetPartsGo`,
  `SlowDown` and `DropNext` say how the parts arrive. The `shownFiles` Fake gives
  `blob:` addresses, which an `<img>`, a `<video>` or a download in the page opens,
  and `EndLinks` ends them all. The three go in a `FakeWorld` after `folders` and
  `assistantData`, in this order: `disk`, `uploadFiles`, `shownFiles`.

### Run it for real

Start `auth`, `connect/cloud-server`, `connect/cloud-ui` and `connect/launcher`
in DevTools' Workbench, as [Try it](../../AGENTS.md#try-it) says.

- Only the Launcher can start it, as only the Launcher holds its setup, so
  this runs the real Launcher. It downloads this Connect from Cloud, which
  built it, and runs it.
- It opens no Cloudflare tunnel. The Workbench sets `PORTLESS_NAME`, so portless
  gives it `https://<port>.<that name>…`, as Safari blocks a plain
  `http://127.0.0.1` address. Without it, its address is its own
  `http://127.0.0.1:<port>`. Only `--env local` reads it.

### Build the file the Launcher downloads

```sh
pnpm -F @kestack/connect-server build
```

- `dist/connect-server.mjs` is all of it in one file, and `dist/connect.json`
  says the Launcher it needs, by the revision of the Launcher's contract.
