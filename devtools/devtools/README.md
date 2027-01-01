# @kestack/devtools

Local DevTools: a host for Kabuki apps, to see and control each one open in a browser, from a screen or over MCP

## Big picture

`devtools` starts one loopback server. Every Kabuki app open in a browser
while it runs dials it as a Kabuki Session, through
[@kestack/devtools-kabuki](../kabuki/README.md). The server serves that
package's routes, its `kabuki_*` MCP tools at `/mcp` for an AI agent, and a
browser app that lists the Kabuki apps open now and the Flows
of each ([ADR 0022](./docs/adr/0022-devtools-only-hosts-kabuki-sessions.md)).

How the parts fit together, and where a change goes, is in
[docs/story.md](./docs/story.md). Terms are defined in
[CONTEXT.md](./CONTEXT.md). Decisions are in [docs/adr/](./docs/adr/). The
code holds no comments; what it cannot say for itself is in
[docs/implementation-notes.md](./docs/implementation-notes.md).

## Install

```sh
npm i -g @kestack/devtools
```

Or run it without installing: `npx @kestack/devtools`.

It needs Node 24 or later, and has no peer dependencies.

## Exports

The package has no library subpaths: it ships the `devtools` binary only.

### CLI

| Command                                                                      | What it does                                                                 |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `devtools [--port] [--open] [--token] [--host]… [--origin]… [--no-evaluate]` | Runs the DevTools Server on loopback, or says one already runs on that port. |

| Flag            | Env                | What it does                                                                                                                                                                                 |
| --------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--port`, `-p`  | `DEVTOOLS_PORT`    | The port, `14400` by default, on `127.0.0.1`.                                                                                                                                                |
| `--open`        |                    | Opens DevTools in the default browser.                                                                                                                                                       |
| `--token`       | `DEVTOOLS_TOKEN`   | Every Kabuki Session must dial with it, as `?token=` or `authorization: Bearer`; any other dial is refused with 403.                                                                         |
| `--host`        | `DEVTOOLS_HOSTS`   | Another Host DevTools is reached at, such as a tunnel's. Repeat it, or give a comma list. There it serves only `/kabuki/connect`. It refuses to start without a token.                       |
| `--origin`      | `DEVTOOLS_ORIGINS` | Another origin whose pages may dial with no token, such as `https://*.example.com`, where `*.` stands for any subdomain. Repeat it, or give a comma list. Pages on this computer always may. |
| `--no-evaluate` |                    | Refuses to run code in a page: `js_eval` answers that it is off.                                                                                                                             |

## Usage

### Start the server

```sh
devtools --open
# devtools running on http://127.0.0.1:14400
```

How it works:

- The server listens on loopback only. `/` is the browser app, and
  `/health` lists every endpoint.
- Run `devtools` again while it runs, and it says
  `devtools is already running on http://127.0.0.1:14400` and stops. When
  something else holds the port, it says so and exits with 1.
- Kabuki apps dial the WebSocket `/kabuki/connect` as Kabuki Sessions: from
  a page on this computer, from an `--origin`, or from anywhere with the
  `--token`. `/kabuki/sessions` and `/kabuki/session/:name` list them and
  pass one's calls to its tab, and answer only a request with no
  `Origin` or DevTools' own
  ([@kestack/devtools-kabuki](../kabuki/README.md)).
- `/mcp` is one MCP server over Streamable HTTP, for an AI agent; see
  below.

### Reach your own production pages

```sh
devtools --token "$(openssl rand -hex 24)" --host devtools.example.com
```

- Point a tunnel at `127.0.0.1:14400` with `devtools.example.com` as its
  Host. On that Host DevTools answers only `/kabuki/connect`, and only with
  the token; read the sessions on `http://127.0.0.1:14400` as before.
- The app passes the tunnel's URL from its Stage, `connect({ url:
  import.meta.env.VITE_DEVTOOLS_URL })`, never a token. Open your own
  production page with `?devtools=<token>` to connect that tab; nobody
  else's page dials. Whoever has the token drives the page and runs code in
  it: keep it to yourself, or start with `--no-evaluate`. Why is in
  [devtools-kabuki's ADR 0007](../kabuki/docs/adr/0007-remote-devtools-takes-only-its-owners-pages.md).

### See and control a Kabuki app

Run the app as you always do, such as with `pnpm dev`, and open it in a
browser while DevTools runs. It shows up by itself in the Sidebar, under
**Kabuki apps**, as a tree: one folder for each app, with how many of it are
open, and under it each Kabuki Session of that app by its name, with a dot
for its status: Connected, or Reconnecting while DevTools waits for it to
dial again. One that never comes back leaves the list. A folded app stays
folded on this device. The arrow keys move through the tree, and left and
right fold and unfold an app. Tap one for its page,
`/kabuki-apps/<name>`, with its [Flows](../../foundation/kabuki/docs/flows.md) to
play when it is in fake mode. Its Actors, its Fakes and its History are read by an
agent, with the `kabuki_*` tools.

- An icon tells a web page from a program, such as a server or a CLI, which
  shows up when the Workbench started it and it calls
  [`connectRuntime`](../kabuki/README.md#connect-a-program-to-devtools).
- Close the app and the page stays, saying **Gone, waiting for <name>**; open
  or reload it under the same name, and its flows are back by themselves.
- How they are shown is in
  [@kestack/devtools-kabuki](../kabuki/docs/overlay.md).

### Run a project's apps

A project describes its apps in one `workbench.ts` at its root, with
[@kestack/workbench](../workbench/README.md). Add the project under
**Workbench** in the Sidebar, open a worktree, and press **Start all**, or
**Start** on a group or an app.

How it works:

- A start runs that app only, and builds it first when any code in the worktree
  changed since its last build. **Build and start**, behind "⋯", always builds.
  An app that others need says so while it is stopped. A change to the code
  takes effect at the next restart.
- The Instances of one app share a build.
- One worktree builds one app at a time. An app then waits up to 30 seconds
  for the apps it uses to answer, when they are running or starting too.
- Each worktree has its own addresses,
  `https://<app>.<group>.<worktree>.<project>.<domain>`, given by
  [portless](https://github.com/vercel-labs/portless), which must be running.
- Running means the process is alive. One that ends by itself is Failed, and
  its log, the build included, says why. Only the latest run is kept.
- Logs and data are in `.workbench/` in the worktree, which git ignores.
  **Delete** removes an app's, for every way it runs.
- Every app stops when DevTools stops, even when DevTools is killed.
- A command is given `KABUKI_DEVTOOLS_URL`, `KABUKI_DEVTOOLS_INSTANCE` and, when
  DevTools has a token, `KABUKI_DEVTOOLS_TOKEN`, so a
  Kabuki program in it, or one it starts with its env, connects to DevTools.
  An app's page lists every Kabuki Session in it; click one for its flows,
  beside the app.
- A `secret()` is typed once for a project, and kept in a file only this user
  can read. DevTools never shows it or gives it to an agent.

### Use a web app in its own browsers

Every `staticSite` is a web app, and so is a command with
`serves: 'web-app'`. Press **+** beside a running one in its worktree. Its
browsers are listed under it: click one to watch it beside the apps.

- **+** opens Chrome. **Open Safari**, on the app's page, opens Safari as an
  iPhone has it: its engine, its size and touch. It is not a real iPhone, so try
  gestures and the keyboard on one.
- The first of each kind is downloaded, once for every project. On a Mac only,
  for now; Safari needs macOS 15 or later.
- Chrome is drawn in a window and Safari in an iPhone. **Full screen** shows it as
  large as fits, and is used the same way.
- The browser has no window. Its page shows in DevTools: click it, then type.
  Shift+Tab leaves it. **Open in Chrome** opens the same running page in a
  tab, for a Chrome.
- Each browser has its own sign-in, kept in `.workbench/` for the next one of
  its kind and number. Open two to be two people.
- Going back leaves it open. **Stop browser**, stopping the app, or DevTools
  stopping closes it.
- It is a Kabuki Session by its name, such as `browser-1.ui.connect.main.shop`,
  when the app calls `connect()`. **Flows**, for an app on fakes, opens its flows
  beside the page. An app run by a command must pass `/__devtools` on to DevTools for
  that.

### See the Flows a change touched

A [Flow](../../foundation/kabuki/docs/flows.md) is what a person does in an app, step
by step, on its fakes: no server, no sign-in. An agent shows them when asked, "show
me the flows":

1. It picks the flows its work touched, and plays them with `flows_test`.
2. `flows_build` builds the app on its fakes and answers links: one for this Mac, one
   for any phone on the same Wi-Fi, and one for anywhere while the tunnel is on.
3. Open one. The button on the page lists the flows, **Changed** ones on top. ▶
   there plays them one after another over the app, and ticks off each that passed. A small
   player says the step, and goes back, forward or to any step.

**States**, beside Flows, has single components, such as a message bar, in
[every state](../../foundation/kabuki/docs/flows.md#component-states) they can be in.
Pick one, and the same small player takes you through its states. The
button hides it, to see the app plain. Agents work with them through the same
`flows_*` tools.

How it works:

- A build is at `/flows/<project>/<worktree>/<app>/`. Each app of each worktree has its
  own, and a new build takes the place of the one before, at the same link.
- Nothing has to be stopped. DevTools serves what was built, also after it is started
  again, until the worktree is deleted. A build is files, so it costs nothing to keep.
- The app needs a fake Way in `workbench.ts`, a `staticSite` with a `build`.
- On the Wi-Fi DevTools serves those builds and nothing else, on the port after its own,
  over https, which a page needs to use a microphone. The certificate is its own, so a
  phone warns once.
- `devtools_tunnel` puts all of DevTools behind one public link, through a Cloudflare
  quick tunnel, when asked. The link carries a key, and without it nothing answers. MCP
  is never reached through it. It closes when asked, two hours after a page was last opened through it, or when
  DevTools stops. It needs `cloudflared`.
- Which flows are flagged, and how each last went, is kept with its build in `.workbench/flows/<app>/`, and the
  ticks on the device.

To play the flows of an app the Workbench runs the fake way, open a browser on it, then
**Flows** above its page, or **Tests** in the worktree, where **On fakes** lists it.

### Play a project's Scenarios

A [Scenario](../workbench/README.md#write-a-scenario) walks through the real
apps as a person would. A group of apps whose `workbench.ts` names a file of
them ends with **Tests**: its Sections, each a part of the story, and under each its
Scenarios with what they prove and how they last ended. Play one, a Section or all,
and see each step with its time and a picture of every browser, in the window or the
iPhone it was. Press a picture to go through them all, each with its step's name.

```sh
devtools scenarios               # all of this worktree's, in a terminal
devtools scenarios connect       # those of one group
devtools scenarios connect/updates # those of one Section
devtools scenarios add-an-app    # some, by their names
devtools scenarios --rebuild     # building every app, changed or not
devtools scenarios --keep-open   # leaving open all they open, to look at
devtools scenarios --clean       # one after another, sharing nothing
```

- They play on the apps that run in the worktree, what you have not committed
  included. An app that isn't up is started. One that runs older code is started
  again, with its data kept.
- An app is built at most once in a play, and what you save meanwhile counts for
  the next one. An app first built after you saved has that change.
- Several play at the same time, each signed in as people of its own.
- An app `onlyForTests` is listed under **Tests**. **Start all** leaves it out; the
  Scenarios that need it start it.
- What they start is marked **Test**, and what you start **You**. Theirs stops as soon as no Scenario
  needs it, passed, failed or stopped, and is deleted with its data. Data that was
  there before stays.
- What you start is yours: they use it, and never stop or delete it.
- While they use an app or a browser, nobody can stop, restart or delete it. DevTools
  says so at once, with **Stop tests** beside it.
- Each Scenario shows how long it took, as do its Section, its group and the whole
  play when all of their Scenarios played together.
- To look at why one fails, choose **Play and keep open** beside **Play**. Everything
  stays, and is yours to stop and delete.
- What several need first, such as a person with a Computer, is a
  [Setup](../workbench/README.md#share-what-scenarios-do-first), played once for them.
- An app that runs another way than its first, such as with the real Google, is
  left alone: the Scenarios that need it fail and say so.
- The command needs DevTools running, and ends with 1 when one failed.
- Pictures and logs are in `.workbench/scenarios/<name>/`, for the latest run.

### Run a project's apps from an agent

```text
workbench_projects      the projects added, and their worktrees
workbench_add_project   a project added by any folder in it
workbench_apps          one worktree's apps: ways, status, address, needs, and
                        the browsers and other Kabuki Sessions in each
workbench_start         all, a group, an app or one Instance, started, and built
                        first when the code changed
workbench_stop          the same, stopped
workbench_log           what one printed, and what it prints next
workbench_delete        an Instance deleted, with its data
workbench_browser_open  one more browser on a running web app, named as its
                        Kabuki Session
workbench_browser_run   Playwright code run on a browser's page
workbench_browser_screenshot  what a browser shows now, or at a phone's size
workbench_browser_log   what its pages printed, and what failed
workbench_browser_close a browser closed, its sign-in kept
workbench_scenarios     the Scenarios of a worktree, and how each last went
workbench_scenario_play some, a Section's, a group's or all played, and how each went
workbench_scenario_stop the one that plays, stopped
```

- `folder` is any folder in the worktree, such as the one the agent works in.
- `workbench_start` answers once each app answers at its address or failed, and
  reloads the browsers open on it.

### Work with Flows from an agent

```text
flows_build      the flows a change touched, flagged in a fresh build: its links
flows_list       an app's flows in their groups, and how each last went; story: what
                 may come next, to put one of its own together
flows_test       some, a group or all played at once, on a phone and a desktop: ✓, or ✗
                 with the step and why
flows_record     a video of each, for a phone or a desktop, with or without sounds
devtools_tunnel  all of DevTools behind one public link, on or off
```

- They take `folder`, any folder in the worktree, and `app`, such as
  `connect/connect-ui`. Nothing has to run first.
- `flows_record` plays a flow in a browser of its own that nobody sees, frame by
  frame, so the video is smooth however busy the computer is. It takes about 5 seconds
  for each second of video, and needs [ffmpeg](https://ffmpeg.org):
  `brew install ffmpeg`. Videos are kept in `.workbench/videos/`, the latest of each.

### Give an AI agent Kabuki over MCP

With the server running, an MCP client reaches it at `/mcp`. In this
repository `.mcp.json` names it, so Claude Code connects to it here with no
setup; elsewhere, add it once. The agent then reads and drives any Kabuki
app connected to DevTools, by its Kabuki Session name.

```sh
claude mcp add --transport http devtools http://127.0.0.1:14400/mcp
```

```text
kabuki_sessions   the live Kabuki Sessions, by name, each a web page or a
                  program: where an agent starts; within: only those of one
                  place, such as connect.main.shop
kabuki_look       the Instances as a tree, each with its State and a short
                  Model; at the Head, problems first; open: one whole
kabuki_instance   one Instance whole: State, Model, Props, Workers and the
                  Messages it takes now
kabuki_timeline   the Chains newest first, one line each, with what changed;
                  filtered by instance, tag or only, paged by before
kabuki_step       one Chain whole: each Message, its Source and its Change
kabuki_send       a Message sent to an Instance, answered once Settled with
                  the Chain it began, the Chains after and new failures
kabuki_fakes      in fake mode, each Fake's state and its Controls
kabuki_control    a Control run on a Fake, answered as kabuki_send is
js_eval           code run in the page as an async function body: what it
                  returns, JSON-safe, or what it threw
```

How it works:

- `/mcp` is `McpServer.layerHttp` from `effect/ai`, on the same loopback
  port. Kabuki's server registers its Toolkit on it, so each tool reads the
  same Kabuki Session registry its RPC does. The Workbench registers its
  own the same way.
- A request with an `Origin` other than DevTools' own is refused, as for
  the Kabuki routes; an MCP client sends none.
- Every answer is small and plain, for a model to read: text, one line per Instance or Chain, values
  written by one printer, as indented `key: value`
  lines, with no `structuredContent` beside it, so nothing is said twice.
  A payload is one line of TypeScript, `SignInAs { email: string; name:
  string }`. A look or a timeline answers in a few
  hundred tokens. Long text, long lists and wide
  records are cut and say so, and a store's own fields, `$…` and `_meta`,
  are left out.
- An Instance is named by its Actor, `Sidebar`; when that Actor has more
  than one, by its key, `Computer[mac-2]`, or under its parent,
  `Sidebar/Computer[mac-1]`. Every tool takes that name or the full
  address.
- There is no blueprint tool: `kabuki_look` gives each opened Instance the
  Messages its Actor takes in its State now, read from the Blueprint on
  the server. Only the Messages with a description are listed, as the ones
  a person sends; the others are counted as internal. An app that
  describes none has all of them listed.
- `kabuki_look` at the Head starts with what the Work report says is wrong:
  a Worker, Command, Provide or the Layer that failed, a Worker waiting, a
  Command still running. A Model too long for its line is cut, and `open`
  gives it whole.
- `kabuki_timeline` reads the Branch at the Head as Chains: a Chain that
  changed nothing, again and again, is one line, `4–12 worker reachability
  TunnelReachable → Tunnel ×9 · no change`. Every id it gives is a step
  `kabuki_step` and `kabuki_look at:` take.
- `kabuki_send` and `kabuki_control` wait until the app is Settled and no
  Step has changed anything for 250 ms, at most 5 s, or until a new failure
  comes; a Worker that keeps Sending what changes nothing does not hold
  them up.
- `kabuki_fakes` answers with what its stream says first, as a tool answers
  once; the timeline keeps each Kabuki Session's entries and asks `watch`
  only for those after them. A tool's error, such as a Kabuki Session
  name no live one has, comes back as its result, with what is there
  instead.
