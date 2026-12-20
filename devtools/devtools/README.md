# @kestack/devtools

Local DevTools: run any app in fake mode, play its Scenes and take pictures of it, from a screen or over MCP

## Big picture

`devtools` starts one loopback server. It builds any app in fake mode
and serves it, and has a browser app to start and stop them, the RPC the app
calls, and MCP at `/mcp` for an AI agent. Running Kabuki apps connect to it as Kabuki
Sessions, through [@kestack/devtools-kabuki](../kabuki/README.md), and an
agent reads and drives them with the `kabuki_*` MCP tools. The same server
takes a picture of every Scene of a Kabuki app
([ADR 0017](./docs/adr/0017-a-kabuki-core-runs-fake-apps.md)).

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

It has no peer dependencies.

## Exports

The package has no library subpaths: it ships the `devtools` binary only.

### CLI

| Command                                                                                 | What it does                                                                                               |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `devtools [--port] [--open]`                                                            | Runs the DevTools Server on loopback, or says one already runs on that port.                               |
| `devtools kabuki <url> --shots[=folder] [--scene] [--size] [--scale] [--tabs] [--port]` | Plays every Scene of the Kabuki app running at `url`, and saves a picture of each, in `.shots` by default. |

The server reads `DEVTOOLS_PORT` when the flag is absent; it listens on
`127.0.0.1:14400` by default.

## Usage

### Start the server

```sh
devtools --open
# devtools running on http://127.0.0.1:14400
```

How it works:

- The server listens on loopback only. `/fake-apps` lists the Fake Apps,
  and `/fakes/<id>/` is one of them; `/health` lists every endpoint.
- Run `devtools` again while it runs, and it says
  `devtools is already running on http://127.0.0.1:14400` and stops. When
  something else holds the port, it says so and exits with 1.
- Kabuki apps dial the WebSocket `/kabuki/connect` as Kabuki Sessions, from
  any origin. `/kabuki/sessions` and `/kabuki/session/:name` list them and
  pass one's calls to its tab, and answer only a request with no
  `Origin` or DevTools' own
  ([@kestack/devtools-kabuki](../kabuki/README.md)).
- `/mcp` is one MCP server over Streamable HTTP, for an AI agent; see
  below.

### Run an app in fake mode

**Fake Apps** lists what is running, each a card with its folder, how many tabs
it is open in, and **Open**; under it, what ran before, one tap from running
again, and every tab open now. **Start an app** takes the folder of an app,
builds it and serves it at `/fakes/<id>/`. Its "⋯" opens it in a new tab, or
stops it and deletes the build. An agent does the same over MCP.

Open one for its page, over the whole window. On a desktop the Panel is on the
left and the app on the right, in a frame of its own; drag the line between
them to resize it, and the bar over the app says its size, with **Open in a
tab**. On a phone the app fills the screen, and **Panel** opens the Panel as a
sheet; drag it down or press × to close it. The Panel is the one
[@kestack/devtools-kabuki](../kabuki/docs/drawer.md) draws over an app, open
at Scenes: play one, change the fake world, look inside. The app in the frame is
asked for a Kabuki Session named for its id, and draws no Panel of its own.
**Rebuild**, behind the "⋯", builds it again after you change its code, at the
same address, and the frame loads the new build.

The app needs one script, which builds it in fake mode and passes on the flags
DevTools adds, `--base` and `--outDir`:

```json
{ "scripts": { "build:fake": "vite build --mode fake" } }
```

- Any folder inside the app works, from any repository.
- Starting one that runs changes nothing. Rebuilding one keeps the old build
  until the new one is done.
- The build ends when you cancel it or close the tab. One that fails says why
  and leaves nothing behind.
- The app must put Vite's base, `import.meta.env.BASE_URL`, before its own
  paths, its Router's too. Its Scenes and pictures also need `connect` with
  no `url`, from [@kestack/devtools-kabuki](../kabuki/README.md).
- Nothing runs when DevTools starts again. The last eight folders are kept, in
  `~/.kestack/devtools/recent-fake-apps.json`, and listed under **Recent**.

### Control an app open in a browser

Every Kabuki app that dialled DevTools is under **Open tabs** in the Sidebar,
and under **Open now** on Fake Apps, with the name it has here, wherever its
browser runs. Open one for the same Panel its own DevTools has: an app in fake
mode shows its Scenes and its fake world too, and any other app only Inside, its
Actors, what each can do now and a box around one on its own screen. Its
Panel's Remote tab opens this page, `/tabs/<name>`.

- Close the app and the page says so; open or reload it, and it is back.
- What the panel shows is in
  [@kestack/devtools-kabuki](../kabuki/docs/drawer.md).

### Take a picture of every Scene

With the server running, and a Kabuki app on its dev server in fake mode,
one command plays each of the app's
[Scenes](../../foundation/kabuki/docs/scenes.md) and saves what it shows.

```sh
npx playwright-core install chromium-headless-shell # once per machine

devtools kabuki http://localhost:5173 --shots
devtools kabuki http://localhost:5173 --shots --scene signs-in --size mobile
# 12 pictures in /app/.shots, 3.1s
```

How it works:

- A picture is `<folder>/<size>/<Scene id>.png`, where a size is `mobile`,
  390×844 with touch, or `desktop`, 1440×900, in the dark theme with
  reduced motion. One already there is replaced; one of
  a Scene that is gone stays until you delete it.
- `--scale 2` gives twice the pixels each way, `--scale 1` the size itself.
  When absent, mobile is at 2, and desktop at 1, which takes a third less
  time over many Scenes.
- `--scene` takes an id or any whole part of one, and takes the Scenes
  after it too.
- The DevTools Server takes the pictures, in several hidden browser tabs at
  once, or as many as `--tabs` says, each a Kabuki Session with storage of
  its own. A tab plays one Scene after another, and pictures each once the
  page has stopped changing.
- The tabs stay open for five minutes after a run, so the next one starts at
  once; they are Kabuki Sessions named `shots-…`, and the screens leave them out.
  They open again when a file the app loaded has changed. One run goes at a
  time.
- Every run takes its pictures again, even when nothing has changed.
- A Scene that fails has no picture: it is listed with its reason, and the
  command exits with 1. One not done in 10 seconds fails too, and the rest
  go on in a new tab.
- A picture shows the app as the Scene's `expect` left it. When two runs
  differ, the Scene ends while something is still loading: have its `expect`
  wait for it. Images on the screen are waited for, up to 5 seconds.

### Give an AI agent Kabuki over MCP

With the server running, an MCP client reaches it at `/mcp`. In this
repository `.mcp.json` names it, so Claude Code connects to it here with no
setup; elsewhere, add it once. The agent then reads and drives any Kabuki
app connected to DevTools, by its Kabuki Session name.

```sh
claude mcp add --transport http devtools http://127.0.0.1:14400/mcp
```

```text
kabuki_sessions   the live Kabuki Sessions, by name: where an agent starts
kabuki_look       the Instances as a tree, each with its State and a short
                  Model; at the Head, problems first; open: one whole
kabuki_timeline   the Chains newest first, one line each, with what changed;
                  filtered by instance, tag or only, paged by before
kabuki_step       one Chain whole: each Message, its Source and its Change
kabuki_send       a Message sent to an Instance, answered once Settled with
                  the Chain it began, the Chains after and new failures
kabuki_fakes      in fake mode, each Fake's state and its Controls
kabuki_control    a Control run on a Fake, answered as kabuki_send is
kabuki_scenes     in fake mode, the app's Scenes as a tree, one line each,
                  under its kind: app, or isolated, one Actor alone; where
                  an agent starts instead of walking the app by hand
kabuki_play       one Scene of either kind played, by its id or its last
                  part: each Scene on the path ✓ or ✗ with its steps, then
                  the look
kabuki_start_fake_app        builds the app of a folder and runs it
kabuki_stop_fake_app         stops it and deletes its build
kabuki_get_fake_apps         those running, each with its URL
kabuki_get_fake_app_scenes  one's Scenes as a tree, each with its id
kabuki_take_shots            a picture of every Scene of one, or of the
                             Scenes asked for: where each is, and each
                             Scene that gave none
```

How it works:

- `/mcp` is `McpServer.layerHttp` from `effect/ai`, on the same loopback
  port. Kabuki's server registers its Toolkit on it, so each tool reads the
  same Kabuki Session registry its RPC does. The five about Fake
  Apps are DevTools' own.
- A request with an `Origin` other than DevTools' own is refused, as for
  the RPC routes; an MCP client sends none.
- Every answer is small and plain, for a model to read: text, one line per Instance or Chain, values
  written by one printer, as indented `key: value`
  lines, with no `structuredContent` beside it, so nothing is said twice.
  A payload is one line of TypeScript, `SignInAs { email: string; name:
  string }`. A look or a timeline answers in a few
  hundred tokens. Long text, long lists and wide
  records are cut and say so, and a store's own fields, `$…` and `_meta`,
  are left out.
- An Instance is named by its Actor, `Sidebar`; when that Actor has more
  than one, by its key, `Projects[computer-2]`, or under its parent,
  `Sidebar/Projects[computer-1]`. Every tool takes that name or the full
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
- `kabuki_play` has the app's tab play the Scene: the app opens anew, as a
  page load would, on a world built again, and the path to the Scene plays.
  An isolated Scene, `Account:signed-in/removes-it`, opens its Actor alone
  in the app's place, drawn with the View its Scenes gave
  `Scene.for(Account, { view })`; the next app Scene draws the app again. The
  tool then waits until it is Settled, as `kabuki_send` does, and answers
  the report and the look; the app is then the agent's to drive.
- `kabuki_fakes` answers with what its stream says first, as a tool answers
  once; the timeline keeps each Kabuki Session's entries and asks `watch`
  only for those after them. A tool's error, such as a Kabuki Session
  name no live one has, comes back as its result, with what is there
  instead.
