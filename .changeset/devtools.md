---
'@kestack/devtools': patch
---

DevTools is now one Kabuki app made of three Tools: Lotel, Monoverse and Kabuki. An AI agent now reaches it through MCP tools at `/mcp` instead of Client Commands. Monoverse shows a Project as its folder tree, checked by `@kestack/monoverse`. Kabuki shows the Inspector for any connected app.

**Breaking**

- Read traces, logs and Kabuki Sessions through the MCP tools at `/mcp`. The `devtools` command now only serves.
- Stop using the `list-traces`, `get-trace`, `kabuki` and `skills` commands, the `--url` option and `DEVTOOLS_URL`. They are gone, as is the shipped `devtools` skill.
- Call each Tool's RPC at its own path: `/rpc/lotel` and `/rpc/monoverse`. `/rpc` and `/story-evidence` no longer answer.
- Name the folders to check as `areas` in a Package's `monoverse.json`. `laymos.config.json` is no longer read.
- Monoverse no longer opens Packages in Laymos and shows no Stories.
- Pick the branch in the Monoverse view. Projects no longer have labels or a Worktree choice when picked.
- Save your Lotel filters again. They are kept under new keys, so filters saved before are lost once.
- Stop relying on `?trace=` to open a Trace. It no longer does.

**Minor**

- Lotel, Monoverse and Kabuki are each one Kabuki Actor that starts from its Input, shown under one header.
- Preferences belong to the app and are shared by every Tool.
- MCP at `/mcp`, on the server's own port. Add it with `claude mcp add --transport http devtools http://127.0.0.1:14400/mcp`.
- `lotel_traces`, `lotel_trace` and `lotel_logs` read Lotel.
- `kabuki_sessions`, `kabuki_look`, `kabuki_timeline`, `kabuki_step`, `kabuki_send`, `kabuki_travel`, `kabuki_fork`, `kabuki_fakes`, `kabuki_control`, `kabuki_stories` and `kabuki_play` read and drive connected Kabuki apps.
- The Kabuki Tool reads a Kabuki Session through its ten calls and shows the Inspector from `@kestack/devtools-kabuki`.
- The Inspector is one Board of the app's Instances over its Timeline. It has each card's Actions, Fork, a preview of a past Step in the app, World for the app's Fakes, and the app's Stories, each played with one click.
- Monoverse shows the repository's folder tree, with each Package as one node. Going into a Package shows its own tree.
- Selecting something draws arcs to what it uses and what uses it, and dims the rest.
- Monoverse's Project picker walks folders from the home folder down. It names each Project by its `package.json` name.
- Branch reads any local branch, from its worktree or straight from git.
- Compare to picks another branch, or Uncommitted to show only work not committed yet.
- Changes marks added, modified and deleted files, and the folders holding them.
- The current place, branch included, is kept in the URL.
- View changes and Browse files open a folder as a tree of its files beside one file's diff, filling the window.
- That view has a resizable divider. Arrow keys and swipes move between files.
- A Package with a `monoverse.json` is checked on the server by `@kestack/monoverse`, the same engine as `monoverse lint`. It runs on any branch, in a worker thread.
- Each Violation carries the CLI's message, line and column. Counts show on every file, folder and Package.
- Modules of a Package that import each other in a cycle are a Violation, with the cycle's path.
- An import that a door or an exception lets through is shown as an Exception, with the reason its `monoverse.json` gives.
- A Package's Warnings, such as too many doors and exceptions, are listed with the selection.
- The view settings choose which Connections are drawn: Violations, Exceptions and Allowed.
- The tree marks leaves: folders that import nothing outside themselves, with a leaf score.
- The tree marks doors, folders and files, and how many folders use each.
- The tree shows how many outside folders a folder reaches.
- Double-clicking a folder, or Show alone, shows it alone with a trail back up. The outside folders it connects to are dimmed, or hidden by a setting.
- From 1200px wide, two side panels hold the project, selection, Packages, Branch, Compare to, Changes and the view settings.
- Reset to default view puts the tree back as it first opened.
- A reload button reads the open project again and keeps what is open and selected.

**Patch**

- The tree and the folder view draw only the rows on screen. A Package with hundreds of files opens and selects quickly, on a phone too.
- Monoverse loads showing the outline of a folder tree and the name of what it is opening.
- A connection's colour shows its direction: what the selection uses, and what uses it.
- `@kestack/monoverse` is a dependency, installed with its native `oxc-parser` and `oxc-resolver`.
