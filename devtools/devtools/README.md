# @kestack/devtools

Local DevTools: run any app in fake mode, play its Scenes and take pictures of it, from a screen or over MCP

## Big picture

`devtools` starts one loopback server. It builds any app in fake mode
and serves it, and has a browser app to add, build and remove them, the RPC the app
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

It needs Node 24 or later, and has no peer dependencies.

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

### Keep your Projects

**Home** lists your Projects. A Project is a git repository, kept by the top
folder of its main checkout. Each row shows its name, from the root
`package.json` or else the folder, and under it the folder, how many worktrees
it has and how many Fake Apps. Its "⋯" copies the folder or **Removes** it:
DevTools forgets the Project, and its Fake Apps stay. A row whose folder is gone
says **Folder not found** and has **Remove** on it.

**Add a project** browses the folders of this computer, from your home folder.
Tap a folder to go in, or a part of the path above the list to go back up; when
the path is too long for the dialog, its middle folders fold into "…". A folder
that is a git repository is badged **Repository**. The filter keeps the folders
here whose name holds what you type. `node_modules`, `.git` and `dist` are left
out; folders that start with a dot show, dimmed, only while **Show hidden** is
on, which DevTools remembers until it reloads. From the keys, the filter keeps
focus: ↓ and ↑ (or Ctrl+N and Ctrl+P) move the highlight, Enter goes into the
folder highlighted, Backspace in an empty filter goes up, and Cmd+Enter (Ctrl+Enter)
presses **Open**. **Open** is on only at
the top folder of a git repository, which the line under the list names, such
as **A git repository: kestack, 4 worktrees**. Opening a Project you have
already added just highlights it.

The first time DevTools starts with this, it makes a Project of the repository
of each app it already keeps.

### Run an app in fake mode

**Fake Apps** lists every app DevTools keeps, under its Project and worktree,
such as `kestack › connect-v2 · feat/connect-v2`; apps outside any Project, or
outside git, are under **Other**. Each row has its name from its package.json,
its path in the repository, and how many tabs it is open in. The same app from
two worktrees is two rows. Tap a row to open its page. Its "⋯" rebuilds it where
it is, with a small spinner beside its name, opens it in a tab when it has a
build, copies its folder, or **Removes** it: DevTools forgets it and deletes its
build, asking first only when a tab has it open. A row whose folder is gone says
**Folder not found** and has **Remove** on it, and opens nothing. Under the
list is every tab open now.

**Add an app** steps through a Project, one of its worktrees, then one of its
packages; the path above the list goes back. With one Project it starts at its
worktrees. The main checkout is first, then every linked worktree wherever it is
on disk, each with its branch. The packages are the workspace's, from the globs
of `pnpm-workspace.yaml`, else of `package.json`'s `workspaces`, else the
repository is one package. Fake Apps, the packages with a `build:fake` script,
are on top; the others are listed below and can't be picked. Tap a Fake App to
add it and open its page, which builds it; one already added says **Added**,
and opens its page. Each step has a filter that works from the keys like the
folder picker's: the arrows or Ctrl+N and Ctrl+P move the highlight, skipping
what can't be picked, Enter chooses, and Backspace in an empty filter goes back
a step. It is served at `/fakes/<id>/`. An agent starts one over MCP.

Open one for its page, over the whole window. On a desktop the Panel is on the
left, under ← and the app's name and where it lives, and the app fills the right in a browser
window; drag the line between them to resize it. The window's bar has
**Reload**, the path the app is at now, its size and **Rebuild**; Open in a
tab and Copy folder are behind the "⋯". The size menu sets the window to a Phone,
Tablet or Laptop, centred in the column, or back to Fit it; a size that does
not fit is made smaller. Drag any edge or corner to size it by hand. On a phone
a slim bar holds ←, the app's name, Rebuild, "⋯" and **Panel**, and the app fills the
screen under it; **Panel** opens the Panel as a sheet, closed by a drag down
or ×. The Panel is the one
[@kestack/devtools-kabuki](../kabuki/docs/drawer.md) draws over an app, open
at Scenes: play one, change the fake world, look inside. Until it hears from
the app it shows a spinner where its tabs go. The app in the frame is asked for
a Kabuki Session named `beside-<id>`, and draws no Panel of its own.
An app with no build yet is built as its page opens: the bar shows the build
as Rebuild does, and the window says **Building <name>…** until the app fades
in. **Rebuild** builds it again after you change its code, at the same address.
Nothing moves while it builds: the button keeps its width with a spinner for
its icon, a line along the bar's bottom shows the build, and the old build
stays, dimmed, until the new one fades in. Cancel is behind the "⋯". A
failed build turns the line red and the button to **Try again**, with the
reason behind the ⓘ beside it.

The app needs one script, which builds it in fake mode and passes on the flags
DevTools adds, `--base` and `--outDir`:

```json
{ "scripts": { "build:fake": "vite build --mode fake" } }
```

- Over MCP, any folder inside the app works, from any repository.
- An app is its folder: two worktrees of one app are two apps, each with its
  own id, which never changes, and its own build. Rebuilding one never
  touches the other.
- Rebuilding builds next to the old build and swaps it in only when the new
  one is done; until then the old one serves.
- The build ends when you cancel it or close the tab. One that fails says why;
  the app stays in the list, to try again or remove.
- The app must put Vite's base, `import.meta.env.BASE_URL`, before its own
  paths, its Router's too. Its Scenes and pictures also need `connect` with
  no `url`, from [@kestack/devtools-kabuki](../kabuki/README.md).
- Builds are kept until the app is Removed, and DevTools serves each again
  when it starts. The list is `fake-apps.json`, and each build is
  `builds/<id>/`, in DevTools' folder,
  `~/.local/share/kestack/devtools/local/` (`$XDG_DATA_HOME` when set). The
  first time, it takes the apps of `~/.kestack/devtools/recent-fake-apps.json`.
  The Projects are `projects.json` beside it.
- DevTools reads worktrees, branches and packages from the files of `.git` and
  of the workspace, with no `git` process. It reads only a full path to a
  folder that is there, and the server listens on loopback only.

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
kabuki_scenes     in fake mode, the app's Scenes as a tree, one line each;
                  where an agent starts instead of walking the app by hand
kabuki_play       one Scene played, by its id or its last part: each Scene
                  on the path ✓ or ✗ with its steps, then the look
kabuki_start_fake_app        builds the app of a folder and serves it; with
                             again, builds it again from its code now
kabuki_get_fake_apps         those served, each with its URL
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
  Isolated Scenes, one Actor mounted alone, are not listed and not played:
  they play only headless, in a test. The tool then waits until it is Settled, as `kabuki_send` does, and answers
  the report and the look; the app is then the agent's to drive.
- `kabuki_fakes` answers with what its stream says first, as a tool answers
  once; the timeline keeps each Kabuki Session's entries and asks `watch`
  only for those after them. A tool's error, such as a Kabuki Session
  name no live one has, comes back as its result, with what is there
  instead.
