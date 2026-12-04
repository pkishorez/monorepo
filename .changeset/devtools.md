---
'@kestack/devtools': patch
---

DevTools is one Kabuki app of three composable Tools, Lotel, Monoverse and Kabuki, and an AI agent now reaches it as MCP tools at `/mcp` instead of through Client Commands. Monoverse shows a Project as its folder tree, checked by `@kestack/monoverse`, and Kabuki gains an Agent that tells an app's Story and chats about it.

**Breaking**

- `devtools` only serves: `list-traces`, `get-trace`, `kabuki` and `skills`, with `--url` and `DEVTOOLS_URL`, and the shipped `devtools` skill are gone. Read traces, logs and Kabuki Sessions through the MCP tools at `/mcp`.
- Each Tool's RPC has its own path, `/rpc/lotel` and `/rpc/monoverse`; `/rpc` and `/story-evidence` no longer answer.
- Monoverse no longer opens Packages in Laymos and shows no Stories. Source roots come from `sourceRoots` in a Package's `monoverse.json`; `laymos.config.json` is no longer read.
- Monoverse's Projects have no labels and no Worktree choice when picked; the branch is chosen in the view.
- Lotel's saved filters are kept under new keys, so filters saved before are lost once, and `?trace=` no longer opens a Trace.

**Minor**

- Lotel, Monoverse and Kabuki are each one Kabuki Actor that starts from its Input, composed under one header; Preferences are the app's, shared by every Tool.
- MCP at `/mcp`, on the server's own port: `lotel_traces`, `lotel_trace` and `lotel_logs` read Lotel, and `kabuki_sessions`, `kabuki_look`, `kabuki_timeline`, `kabuki_step`, `kabuki_send`, `kabuki_travel`, `kabuki_fork`, `kabuki_fakes` and `kabuki_control` read and drive connected Kabuki apps. Add it with `claude mcp add --transport http devtools http://127.0.0.1:14400/mcp`.
- An Agent at `/rpc/agent`: any Tool asks Claude Code about a folder with only Read, Grep and Glob, and gets text, or data when it gives a JSON Schema. Asked with `mcp`, Claude Code also gets DevTools' own `/mcp`. It runs the `claude` on `PATH` and says why when it cannot.
- The Agent's Threads are saved in DevTools' database, by folder and a `kind` the asker names, so they survive a restart and a follow-up resumes the same Claude Code session; `clear` deletes them.
- The Kabuki Tool reads a Kabuki Session through its nine calls and shows the Inspector from `@kestack/devtools-kabuki`: one Board of the app's Instances over its Timeline, with each card's Actions, Fork, a preview of a past Step in the app, and World for the app's Fakes.
- Beside the Inspector, Chat sends questions to the Agent with `mcp`, so it answers in words and can look at and drive the app in view.
- Story: the Agent reads the app's code in a Worktree of its Project, both picked once per app, and answers any question as a story told on the app's Blueprint, one Beat at a time, lighting the cards and links it talks about. Back, Next, Play and the arrow keys step through Beats, and Explore lights any row by hand and adds it to the next question.
- Story cards start folded, opening only what a Beat lights; Story and Chat each have a Clear button for their own Threads in the Worktree.
- Monoverse shows the repository's folder tree with each Package as one node, and a Package's own tree on going in. Selecting something draws arcs to what it uses and what uses it and dims the rest.
- Monoverse's Project picker walks folders from the home folder down and names each Project by its `package.json` name.
- Branch reads any local branch, from its worktree or straight from git; Compare to picks another branch, or Uncommitted for only the work not committed yet; Changes marks added, modified and deleted files and the folders holding them. The place, branch included, is in the address.
- View changes and Browse files open a folder as a tree of its files beside one file's diff, filling the window, with a resizable divider and arrow keys and swipes between files.
- A Package with a `monoverse.json` is checked on the server by `@kestack/monoverse`, the same engine as `monoverse lint`, on any branch, in a worker thread. Each Violation carries the CLI's message, line and column, and counts show on every file, folder and Package.
- An import a door or an exception lets through is shown as an Exception, and the view settings choose which Connections are drawn: Violations, Exceptions and Allowed.
- The tree marks leaves (folders that import nothing outside themselves, with a leaf score), doors and how many folders use each, and how many outside folders a folder reaches.
- Double-clicking a folder, or Show alone, shows it alone with a trail back up; the folders outside it that it connects to are dimmed, or hidden by a setting.
- From 1200px wide two side panels hold the project, selection, Packages, Branch, Compare to, Changes and the view settings; Reset to default view puts the tree back as it opened.
- A reload button reads the open project again and keeps what is open and selected.

**Patch**

- The tree and the folder view draw only the rows on screen, so a Package of hundreds of files opens and selects quickly, on a phone too.
- Monoverse loads with the outline of a folder tree and the name of what it opens.
- A connection's colour is its direction: what the selection uses, and what uses it.
- `@kestack/monoverse` is a dependency, installed with its native `oxc-parser` and `oxc-resolver`.
