---
'@kestack/connect-plugin-code': patch
---

The code Plugin does real coding work with Claude Code, Codex or Antigravity in a folder on a Computer. The work happens in Sessions that the User steers, forks and settles. It is tested end to end in fake mode on desktop and phone, and once on each real harness.

**Breaking**

- `./fake` no longer exports `fakeEdges` and `fakeGit`. Use `fakeWorld` and `fakeServices`.

**Minor**

- It finds each harness on its Computer and turns it on only once it is installed and signed in. For Claude Code, an API key counts as signed in.
- It tests each harness with a one-line prompt.
- One permissions file maps Ask, Auto and Full access to each harness's own settings.
- Folders under your home folder open as Projects. Each Project shows its branches, worktrees and the Sessions in them.
- A Project picker covers every Computer. Its folder browser opens or creates a folder.
- A new Session starts in its Where: here, a branch already checked out in a worktree, a new worktree, or a branch switch of the main folder.
- A branch switch is refused while a Session runs there or the folder has uncommitted changes.
- A branch switch asks you to confirm when idle Sessions would see another branch.
- If a start fails, the branch switch or worktree made for it is undone.
- git errors are shown in plain words.
- Sessions can start, be steered and stop. They ask questions and approvals, fork, take Asides, and get titles and attachments.
- At startup, a sweep resumes a cut-off turn once.
- Every record a harness gives is kept as it came, and shaped for display when read.
- The list shows the active Sessions of every code Instance, newest activity first.
- The list groups by nothing, by Computer or by Project.
- A Settled tab holds settled Sessions. Settle with a swipe or the menu, with Undo.
- When picked, the Plugin opens the first Session in its list.
- The Project page starts a Session. It has a Where picker and a prompt that offers the harness's skills and takes files.
- One picker sets harness, model, effort and permission. It is remembered per Project.
- Send shows each step of the start, then opens the Session.
- The `/` picker over the prompt lists a harness's skills, grouped by source: Project, Personal, each plugin, System and Other.
- Codex reports the source itself. For Claude Code, the source is read from the `.claude/skills` folders of the Project and of home, and from a `plugin:` prefix.
- Codex skills are also picked with `/`, and are sent as `$name`.
- The Session page opens at the end of its transcript, loads older pages as you scroll up, and follows the harness as it writes.
- The transcript shows Markdown replies, folded tool calls, sub-agents in a dialog, images in the Gallery, Aside cards, and Fork at the end of each turn.
- Beside the prompt are Stop, the next turn's model, Ask aside and a context ring.
- While the harness asks a question, a Question panel takes the prompt's place.
- It has every Plugin's shape. Its Contract is in `src/contract/index.ts`.
- Its server is a Kabuki tree over one Std Table. Its page is its own Kabuki tree with the same nouns.
- The page ships in its Package with its title and icon. The App draws it at `/plugins/code`.
- Each Project, Session and Settings page has its own URL.
- The server's root, Code, answers the Plugin API with its Operations, one line each.
- Under Code is one Harness child per harness. A Harness is Checking, then Ready or Unready on each round of checks.
- Under a Ready Harness is one Session child per Session with a turn running.
- Code gives its children two Capabilities: Store, for their writes to the table, and Turns, for how a turn went.
- Its services are the outside world only: `disk`, `git` and `harnesses`.
- Code is Opening while it marks a turn that a stop left running as interrupted and queues it to resume. Then it is Open.
- When its table cannot be read, Code is Failed and the Plugin cannot run. It says why.
- A turn whose harness stops being Ready ends `failed`, with why.
- Settings shows each Computer's harness cards.
- On a Project whose Computer has no harness turned on, Settings shows those cards first.
- `./fake` runs the same server on fake harnesses, an in-memory disk and a fake git, with a seeded Session of 2,000 turns.
- git and the harnesses are Fakes with knobs. git has `FailNext` and `SetChanged`. The harnesses have `Install`, `Uninstall`, `SignIn` and `SignOut`.
- `fakes` and `fakeServerOver` put them in an App's FakeWorld.
- `fakeWorld` and `fakeServices` build them for a test.
- `FAKE_REPOS` are the repositories fake mode opens.

**Patch**

- A new Session's or Fork's id is one plain path segment.
- A start with an id already in use is refused before anything is made, so it never removes another Session's worktree.
- A failed steer no longer marks its turn failed.
- Ask aside no longer submits the page's form.
- The Session page names its Project, not its worktree's folder.
- The Project page waits for its Computer.
- The model chip gets narrower on a phone, so Aside stays in view.
- Starting a Session whose harness fails at once now answers with why, instead of hanging.
- A failed start leaves no Session, records or attachments behind.
- It is released again: its Release Log has a Release with this server and page.
