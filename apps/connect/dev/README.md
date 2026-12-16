# connect-dev

Runs every part of Connect at once for development, and tests them together: each pair across its contract, then the todos Plugin from its page to its Computer.

## Big picture

Connect is the CLI in [`cli/`](../cli/README.md), the Cloud in
[`cloud/`](../cloud/README.md), the Hub in [`hub/`](../hub/README.md),
deployed together by [`deploy/`](../deploy/README.md), and the Plugins in
[`plugins/`](../plugins/).
This package is where you go to work on them together. It holds no code of
any of them: it runs them side by side, and holds the tests that run them
together: Ring 3, each pair across its contract, and Ring 4, the todos
Plugin from its page to its Computer. Connect's words are in
[CONTEXT.md](../CONTEXT.md) and its decisions in [docs/adr/](../docs/adr/).

`dev:real` needs the local Auth Worker at `auth.kishore.computer`, which
`apps/auth` runs once for every worktree. It never starts its own. A Chat
runs the agent installed and signed in on the Computer.

## Usage

### Run Connect for real on this machine

```sh
pnpm -F auth-worker dev  # once, for every worktree
pnpm -F connect-dev dev:real
pnpm -F connect-dev dev:real second  # another Computer, dev-second, beside the first
```

- It stops at once, saying so, when the Auth Worker does not answer.
- It starts Cloud's `dev:real` (in `deploy/`) under Portless, waits until it
  answers, then starts `ke-connect serve dev` against it, with a real
  Cloudflare tunnel.
- Given a name, it runs the Computer `dev-<name>` instead. When Cloud
  already answers, it runs only the Computer against it, so a second
  run sits beside the first. Each Computer signs in on its own.
- A new Computer starts with every app off. Add one from the Hub: open the
  Computer, then Add. This Cloud lists every folder in
  `apps/connect/plugins/` as an official app, but a `local-` one, and the CLI builds it from
  source; a change shows as a new `local-` Version.
- For an app of your own, in a folder named `local-<name>`, run
  `ke-connect add ./local-<name> --name dev`: it runs on this Computer only.
- The Computer `dev` keeps its data in `apps/connect/dev/.dev/`, git-ignored, never in
  the folders a Computer of the User's own uses.
- Ctrl-C stops both; either one stopping stops the other.

### Run Connect against a preview or staging

Each shows the command that runs the CLI built with it, in its Hub and, for a
preview, in a comment on the pull request:

```sh
npx https://pkg.pr.new/@kestack/connect@<commit>
```

- Every pull request that touches Connect gets its own Connect at
  `pr<N>-connect.kestack.dev`, with its own database and its own Versions,
  signed in through the staging Auth Worker, `auth.kestack.dev`, and removed
  when the pull request closes. Staging is at `connect.kestack.dev`.
- The Computer is named for its Stage, and each name has a folder of its own
  in `~/.local/share/kestack/connect/`: `main` is production's, and `staging`,
  `pr1` and `pr2` are beside it. All of them can run at once. A folder stays
  until `ke-connect forget --name pr<N>` and deleting it.
- It needs no flags: the package is published with its own `defaults` in
  `package.json`, a name and a Cloud, where npm's has `main` and production.
- After a push, stop it and run the new command: same name, same data. The
  pull request's number in place of the commit works once only, as npx then
  keeps that build.
- Add an app from the Hub: open the Computer, then Add. The CLI downloads it
  from `/releases/` there and checks its hash, as a User's Computer does.
- For an app of your own, in a folder named `local-<name>`, run the command
  with `add ./local-<name>` after it: it runs on this Computer only, built
  from that folder.
- The preview's web app is named "PR <N> Connect", staging's "Staging
  Connect", both with an amber icon (`hub/preview-icons/`). For the iPhone app,
  see [the Shell](../shell/README.md#put-the-app-on-a-phone).
- Open the Hub's URL on any device, a phone too, to reach the Computer.

### Look at a Plugin's frame in real browsers

```sh
pnpm -F connect-dev frame:look
pnpm -F connect-dev frame:look --browser webkit --plugin todos --no-build
pnpm -F connect-dev frame:look --package local-ai-explainer=<folder>  # a Package built before
```

jsdom draws nothing, so a page that runs but wears no theme passes every
test. This opens the real thing in Chrome and WebKit, through
`playwright-core`, and is not part of `test`, as CI has neither browser.

- It builds `todos` and `local-ai-explainer` with `ke-connect build`, unless
  `--no-build` finds them built.
- `scripts/frame-look/hub.ts` is the Hub's side, in the browser: the Hub's own
  Frames service serves the Host to the frame, and on the web its Pages
  service builds the frame's document from the Bundle, mounted from a `blob:`
  URL with `sandbox="allow-scripts"`. In the phone app's way the frame is
  `index.html` from the Package's own origin, unsandboxed. Only Cloud, the
  Phone, the Agents and the accounts behind them are stand-ins.
- In each, the Hub switches its own theme to light, dark, then paper, and
  the page must show it: `data-ui-theme` and `data-framed` on `<html>`, an
  opaque background that is the theme's, text at 7:1 or more, Inter, nothing
  marked hidden showing and nothing thrown. Then it opens the chat over the
  page, in light and dark: its surface must be the theme's, over the page's
  title. AI Explainer also runs in the phone app's way in its own fake mode,
  with a message sent to its fake agent.
- Both browsers look at both ways. WebKit once lost its page to a `data:`
  module of a Plugin's size, which is why the Hub now has the frame make a
  `blob:` of its own code.
- Screenshots of each go to `--out`, by default `connect-frame-look` in the
  system's temporary folder. Look at them.

### Run the real journey on this machine

```sh
pnpm -F connect-dev real
```

One person's day, with every box real and nothing deployed: Auth, Cloud,
the Hub, a CLI and todos, driven through Chrome by `playwright-core`. It
needs Chrome installed, and takes about half a minute. It is not part of
`test`, so pull requests never run it.

- `tests/real/journey.test.ts` is the journey, in plain steps: Dev signs
  in, starts a Computer and approves its sign-in, adds Todos, turns on its
  agents, asks the Chat to add "Buy milk" and sees it in the list; the
  Computer restarts and "Buy milk" is still there. Then Grace signs in and
  sees no Computer of Dev's. `tests/real/steps.ts` holds the steps.
- `tests/real/stack.ts` starts the stack on `*.kestack.localhost`, which
  Chrome treats as a secure origin: auth-toolkit's real Auth Worker with its
  built pages over an in-memory database, Cloud's real Worker with the real
  sign-in check over Node's SQLite, and the Hub built by `deploy/`'s own
  Vite config. Cloud lists todos as a release archive made by `ke-connect
  releases`, which the Computer downloads and checks, as a User's does.
- A Computer is `tests/real/computer.ts`, a CLI in its own process through
  `@kestack/connect/testing`, with its own folder in the system's temporary
  folder. It signs in by the real device flow: the test opens the link it
  prints and taps Approve on Auth's page. Restarting it is a new process
  over the same folder.
- Signing in skips only Google: `signInForTests` from
  `@kestack/auth-toolkit/worker/testing` makes a real Session on the local
  Auth Worker, and the test puts its cookies in the browser. That door
  refuses any Auth Worker not on `localhost`, and lint refuses it in every
  package but this one, so it is never deployed.
- When a step fails, it says what the screen showed, and the screenshots and
  the Computer's folders stay in the temporary folder it names.

What it does not cover:

- Google, Cloudflare (Workers, D1, the CDN and the Tunnel: the Computer is
  reached at `127.0.0.1`), the deploy Worker's own routes such as
  `/rpc/version`, and the published npm package of the CLI.
- A real AI agent: the Chat runs the CLI's scripted agent, which runs any
  line `call <tool> <json>` through the real Door.
- WebKit, phones and the Shell; `frame:look` looks at WebKit.

### Test Connect together

```sh
pnpm -F connect-dev test
```

Nothing reaches the network, cloudflared or GitHub. The pieces are real;
only what stands between them is in memory:

- `tests/world.ts` is the shared world: Cloud's real Worker in this process
  over SQLite, a fake Auth Worker that signs the CLI in by the device flow,
  two people (`DEV`, `GRACE`) with cookies, and a browser whose `fetch`
  reaches the Worker in memory on Connect's origin with the cookie of the
  person it signs as. Real CLIs join it as Computers; the only fake is the
  Tunnel, which points the Worker at a CLI's local port. Unplugging a
  Computer takes its Tunnel down and cuts what is open through it.
- A Computer is a real CLI in this process, started by
  `startComputer` from the CLI's own `@kestack/connect/testing` door: the Cli
  Actor with its real services, the Tunnel and the Release downloads handed
  in. `buildFolder` from the same door is `ke-connect build`. Nothing here
  reaches into another package's `src/`, save the todos Plugin's folder,
  which has no exports.
- `tests/frame.ts` is a Plugin's frame with both ends real: the Hub's Host
  server on one end of a `MessageChannel`, the kit's Host client on the
  other, and todos' Replica, mutation and client over it. It also gives the
  Hub's real Cloud and Agents services as a browser tab on Connect's origin
  runs them.

The test Cloud takes a release list, as a deployed one does: todos built
from its folder by `ke-connect build`, or an archive made by `ke-connect
releases` that the Cloud serves at `/releases/`.

#### Ring 3: each pair across its contract

- `tests/seams/cli-cloud/`: a real CLI and Cloud's Worker. The CLI reports
  by Heartbeat and is listed online; it runs the app Cloud asks for at the
  Version Cloud lists; it answers a call and a stream Cloud forwards,
  signed, with its own errors as its own; the Live line tells each app's
  state as it changes; after a deploy it moves to the newer release with
  its data kept; an archive that is not the one listed is refused and
  nothing of it runs.
- `tests/seams/hub-cloud/`: the Hub's real Cloud service and Cloud's
  Worker, with a stand-in Computer behind the Tunnel that checks each
  forward's signature. Signed out, the Hub says Cloud is unreachable; the
  listing follows each Computer's Live line; a change is told to the
  Computer; Cloud's releases and its refusals; a relayed call, a stream the
  Hub leaves stopping on the Computer, a file whole and by range, a file
  link anyone holding it can fetch, the Bundle with every file intact; an
  app turned off on one Computer relays nothing to it; another account's
  Computer is refused.
- `tests/seams/hub-kit/`: the Hub's real Host server and the kit's real
  Host client over a real `MessageChannel`, running todos' client, Replica
  and mutation: calls, streams and their cancel, an action's own error
  (`CallFailed`) and the Hub's (`HostRefused`), files and links,
  `'ephemeral'` and `'persistent'` storage, `Drawn`, insets and the tidy of
  Computers and of signed-out accounts; and, in a page, the one-message
  handshake: the Hub serves the Host on the port the page hands over.

#### Ring 4: from the page to the Computer

- `tests/e2e/todos.test.ts`: a signed-in person sees their Computer online
  running todos; the todos frame connects, a todo added through the kit's
  mutation lands in the Computer's own SQLite and comes back through the
  Replica, and one added by an MCP client with the Plugin's Credential
  shows there too; a Computer whose Tunnel goes down is shown offline, then
  online again; a second account sees none of it and its frame can't reach
  it.
- `tests/e2e/access.test.ts`: every refusal, through HTTP: signed out, a
  page on another site at a Computer or the Hub API, another account at
  this Computer, a call to the Computer that Cloud did not sign, MCP
  without a Credential, a Plugin's Credential at another Plugin.
- `tests/e2e/agents.test.ts`: the Hub's real Agents service starts a Chat
  on the Computer; a danger call waits for approval and runs once
  approved.
- `tests/e2e/data.test.ts`: a new Version whose tables would break the
  data is held with its reason while the old one runs; `ke-connect update
  --force` sets the old database aside, renamed and still on disk, and
  starts afresh; a safe Version is taken.
- `tests/e2e/local.test.ts`: `ke-connect add` of a folder named
  `local-<name>` runs it on that Computer and leaves it off on another,
  where the Hub's relay can't reach it; a folder not named so is refused,
  and so is the same name from a second Computer.
- The files run one after another, so two never build a Plugin at once.
