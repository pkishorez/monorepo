---
'@kestack/connect-plugin-code': patch
---

The code Plugin does real coding work with Claude Code, Codex or Antigravity in a folder on a Computer, as Sessions the User steers, forks and settles. It is checked end to end in fake mode on a desktop and a phone, and once on each real harness.

**Breaking**

- `./fake` no longer exports `fakeEdges` and `fakeGit`: use `fakeWorld` and `fakeServices`.

**Minor**

- It finds each harness on its Computer, enables it only once it is installed and signed in, an API key counting for Claude Code, and tests it with a one-line prompt. One permissions file maps Ask, Auto and Full access to each harness's own settings.
- Folders below home open as Projects, each with its branches, worktrees and the Sessions in them, from a Project picker across every Computer with a folder browser that opens or creates a folder.
- A new Session goes in its Where: here, a branch already out in a worktree, a new worktree, or a switch of the main folder, refused while a Session runs there or it has uncommitted changes, and confirmed when idle Sessions would see another branch. A branch switch or worktree made for a start that fails is taken back, and git errors read in plain words.
- Sessions start, steer, stop, ask questions and approvals, fork, take Asides, get titles and attachments, and a startup sweep resumes a cut-off turn once. Every record a harness gives is kept as it came and projected on read.
- The list shows the active Sessions of every code Instance, newest activity first, grouped by nothing, Computer or Project, with a Settled tab and Settle by swipe or menu with Undo. Picked, the Plugin opens the first Session its list shows.
- The Project page starts a Session: a Where picker, a prompt offering the harness's skills and taking files, and one picker for harness, model, effort and permission, remembered per Project. Send shows each step of the start, then opens the Session.
- The `/` picker over the prompt lists a harness's skills under where they come from: Project, Personal, each plugin, System and Other. Codex says so itself; for Claude Code it is read from the `.claude/skills` folders of the Project and of home, and a `plugin:` prefix. Codex skills are picked with `/` too, and go in as `$name`.
- The Session page opens at the end of its transcript, pages upward and follows the harness as it writes: Markdown replies, folded tool calls, sub-agents in a dialog, images in the Gallery, Aside cards and Fork at each turn's end. Beside the prompt sit Stop, the next turn's model, Ask aside and a context ring, and a Question panel takes its place while the harness asks.
- It has every Plugin's shape: its Contract in `src/contract/index.ts`, its server as a Kabuki tree over one Std Table, and its page as its own Kabuki tree with the same nouns, shipped in its Package with its title and icon and drawn by the App at `/plugins/code`, each Project, Session and Settings page at its own URL.
- The server's root, Code, answers the Plugin API with its Operations, one line each. Under it is one Harness child per harness, Checking, then Ready or Unready on each round of checks, and under a Ready one, one Session child per Session with a turn running; Code gives them two Capabilities, Store, their writes to the table, and Turns, how a turn went. Its services are the outside world only: `disk`, `git` and `harnesses`.
- Code is Opening while it marks a turn a stop left running as interrupted and queues it to resume, then Open; when its table cannot be read it is Failed and the Plugin cannot run, saying why. A turn whose harness stops being Ready ends `failed`, with why.
- Settings shows each Computer's harness cards, first on a Project whose Computer has none enabled.
- `./fake` runs the same server on fake harnesses, a disk in memory and a fake git, with a seeded Session of 2,000 turns. git and the harnesses are Fakes with knobs: git's `FailNext` and `SetChanged`, and the harnesses' `Install`, `Uninstall`, `SignIn` and `SignOut`. `fakes` and `fakeServerOver` put them in an App's FakeWorld, `fakeWorld` and `fakeServices` build them for a test, and `FAKE_REPOS` are the repositories fake mode opens.

**Patch**

- A new Session's or Fork's id is one plain path segment, and a start with an id in use is refused before anything is made, so it never removes another Session's worktree; a failed steer no longer marks its turn failed.
- Ask aside no longer sends the page's form, the Session page names its Project rather than its worktree's folder, the Project page waits for its Computer, and the model chip narrows on a phone so Aside stays in view.
- Starting a Session whose harness fails at once answers with why instead of hanging, and leaves no Session, records or attachments behind.
- It is released again: its Release Log has a Release with this server and page.
