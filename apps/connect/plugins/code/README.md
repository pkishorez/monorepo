# @kestack/connect-plugin-code

The code Plugin: real coding work with Claude Code, Codex or Antigravity in a folder on a Computer, as Sessions kept as the harness's Raw Records

## Big picture

Code runs a Coding Harness in a Project on one of the User's Computers, as
Sessions the User steers, forks and settles: the successor of the Code app.
What a Project, a Session, a Raw Record, a Projection and Settled are is in
[../../CONTEXT.md](../../CONTEXT.md); why Code keeps Raw Records and projects
them on read is [ADR 0029](../../docs/adr/0029-code-and-bot-keep-raw-records-and-project-on-read.md).
It runs each harness through `@kestack/ai-toolkit/harness/*` and draws its
records with `@kestack/ai-toolkit/projection`.

It is laid out as [bot](../bot/README.md) is. `src/plugin.ts` is the
Contract, put together from `src/contract/`: the harnesses with their fixed
model and effort lists, the central permissions file
(`contract/permissions.ts`: Ask, Auto and Full access, mapped to each
harness's own settings; a level a harness cannot do is left out for it), the
Projects and the Sessions. `src/edges/` are the Edges, the harness processes,
the disk and git, each real and fake. `src/serve/` is the Plugin Server, in
levels, each using only those below it: `store/` keeps everything in the
Instance's SQLite through `Plugin.table`; `harnesses/` finds, enables and
tests each harness on this Computer; `projects/` and `sessions/` answer for
Projects and Sessions. How folders open as Projects and how a new Session is
put in its Where, checks and undo included, is [docs/where.md](docs/where.md);
how a Session runs (turns, steers, stop, questions, Forks, Asides, titles,
attachments and the startup sweep) is [docs/sessions.md](docs/sessions.md).

The store keeps every record a harness gives as it came, JSON text in one
row per record, ordered by a ULID id, beside the records Code writes itself
(a turn's prompt, errors, Asides, a turn cut off). `Messages` pages a
Session, and a Fork through the Sessions it was forked from, from its end
upward: it reads records newest first, projects each run of one writer's
records with that writer's projector, and stops once it has a page of
Messages; `older` is where the next page starts. `LiveMessages` follows the
records written after a point. `Sessions` answers in the std-toolkit replica
format, as bot's `Chats` does, but a replica with no cursor yet gets only the
active Sessions; after that it gets every change, so it learns when one is
settled or brought back. Settled Sessions come only on request,
`SettledSessions`, latest first.

`src/ui/` is the Plugin UI, which the App mounts at `/plugins/code`, in the
levels of its tree: this browser's view settings (Group by, a local
Collection of the `code-device` replica); every code Instance's replica of
Sessions and Projects (`code`), joined; the session list in the App's nested
panel, with its Settled tab read on request; and the pages under it: a
Session, a Project and the settings, each Computer with its harness cards.
The Project page starts a Session: the Where line, the prompt with the
harness's skills and attached files, and the model picker (harness, model,
effort and permission, kept per Project in `code-device`, else the last
choice); a Computer with no harness enabled shows its harness cards first.
Send shows the start's steps, then opens the Session.
The Session page opens at the end of its transcript from the page `Tails`
keeps, pages upward through `Messages`, and follows `LiveMessages` from the
newest record it has. Messages are drawn as items: a prompt, a reply in
Markdown, a run of reasoning and tool calls folded into one line (each call
drawn by its kind, a sub-agent opening its own work in a dialog, images in
the Gallery), an Aside card, a turn's end with Fork. A cut output is read
whole with `WholeMessage` when its step opens. Under it, the prompt steers
a turn that runs; Stop, the model for the next turn (the harness stays),
Ask aside and the context ring sit beside it, and an open question or
approval takes its place until answered.
The Project picker opens a folder with the folder browser. A row coming into
view fetches its Session's last page ahead into `Tails`, a capability of the
root that keeps the latest page of the last ten Sessions opened and of ten
more fetched ahead.

No harness is enabled at first. Each is checked when the server starts and
on `CheckHarnesses`: not on the `PATH` is Missing, with an install hint;
found but not signed in (Claude's `about`, Codex's `account`) is SignedOut,
with the command to sign in; Antigravity has no cheap sign-in check, so
found is Ready and its Test tells. Only a Ready harness may be enabled, kept
in the Instance's data. `TestHarness` sends one line in a throwaway folder
in plan mode and answers the reply, or fails with why.

## Exports

### `./api`

| Export                | What it does                                                                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `CodePlugin`          | The Plugin Contract: its name, what it is about, and its API; it has no MCP.                                            |
| `CodeApi`             | The Plugin API: the harness, Project and Session calls together.                                                        |
| `HarnessesApi`        | `Harnesses`, `CheckHarnesses`, `EnableHarness`, `DisableHarness`, `TestHarness` and `Skills`.                           |
| `ProjectsApi`         | `Projects`, `ListFolder`, `CreateFolder`, `OpenProject` and `Branches`.                                                 |
| `SessionsApi`         | The Session list and pages, `Settle`, `Unsettle`, and starting, sending, stopping, answering, Asides and Forks.         |
| `HARNESSES`           | Claude, Codex and Antigravity, in the order the cards show.                                                             |
| `Harness`             | The Schema of a harness's name.                                                                                         |
| `HARNESS_NAMES`       | Each harness's name as a person reads it.                                                                               |
| `FORKS`               | Whether each harness can fork, and so offers Fork and Aside.                                                            |
| `MODELS`              | Each harness's fixed, short list of models, Default first.                                                              |
| `DEFAULT_MODEL`       | The id of Default, the harness's own choice.                                                                            |
| `Model`               | A model: its id, its name, and whether Auto runs in the harness's own auto mode on it.                                  |
| `EFFORTS`             | The efforts each harness takes.                                                                                         |
| `Effort`              | The Schema of an effort.                                                                                                |
| `Found`               | What a harness check found: Checking, Ready, SignedOut with how to sign in, Missing with how to install, or Failed.     |
| `HarnessCard`         | One harness on this Computer: what was found, whether it is enabled, and its models.                                    |
| `Skill`               | A skill a harness offers in a folder.                                                                                   |
| `LEVELS`              | The permission levels: `ask`, `auto` and `full`.                                                                        |
| `Level`               | The Schema of a permission level.                                                                                       |
| `DEFAULT_LEVEL`       | Auto, the level a new Session gets.                                                                                     |
| `LEVEL_NAMES`         | Each level's name: Ask, Auto, Full access.                                                                              |
| `LEVEL_ABOUT`         | One line on what each level lets a harness do.                                                                          |
| `PERMISSIONS`         | Each harness's own settings for each level it can do.                                                                   |
| `CLAUDE_WITHOUT_AUTO` | Claude's Auto on a model with no auto mode: accept edits.                                                               |
| `levelsOf`            | The levels a harness can do.                                                                                            |
| `claudePermission`    | Claude's settings for a level on a model with or without auto mode.                                                     |
| `Project`             | A Project: its folder, its name and when it was opened.                                                                 |
| `Folder`              | A folder in a listing.                                                                                                  |
| `FolderListing`       | The folders inside a folder, to pick a Project from.                                                                    |
| `Branch`              | A git branch, local or remote, the other folder it is out in, and the Sessions there.                                   |
| `Branches`            | A Project's git state: not git, or its main folder's branch, changes and Sessions, and its branches.                    |
| `Where`               | Where a new Session runs: here, an existing branch, or a new branch, in a worktree or the main folder.                  |
| `Session`             | A Session: its Project, folder, branch, harness and native id, settings, title, state, needs-you mark and Settled time. |
| `SessionState`        | `idle`, `running`, `failed`, `cancelled` or `interrupted`.                                                              |
| `Settings`            | A Session's model, effort and permission level.                                                                         |
| `ForkedFrom`          | The Session and record a Fork starts after.                                                                             |
| `Attachment`          | An image or file sent with a prompt.                                                                                    |
| `Prompt`              | What the User sends: trimmed, one to 100,000 characters.                                                                |
| `PROMPT_MAX`          | The longest a prompt may be.                                                                                            |
| `MessagePage`         | One page of a Session's Messages and where the next older page starts.                                                  |
| `PAGE`                | How many Messages a page holds at least, unless the Session has fewer.                                                  |
| `StartStep`           | How starting a Session goes: each step, then the Session.                                                               |
| `START_STEPS`         | The steps of starting a Session.                                                                                        |
| `HarnessNotReady`     | Enabling a harness that is not found or not signed in.                                                                  |
| `HarnessNotEnabled`   | Using a harness that is not enabled on this Computer.                                                                   |
| `HarnessFailed`       | A harness that could not start or answered with an error.                                                               |
| `SessionNotFound`     | A Session the Instance does not have.                                                                                   |
| `NotForkable`         | A Fork or Aside that cannot be made: the harness cannot fork, or the point is not the end of a turn.                    |
| `QuestionNotAsked`    | Answering a question the harness no longer asks.                                                                        |
| `ProjectNotFound`     | A Project the Instance does not have.                                                                                   |
| `FolderNotFound`      | A folder that is not there.                                                                                             |
| `OutsideHome`         | A folder outside the home folder.                                                                                       |
| `FolderUnreadable`    | A folder that cannot be read.                                                                                           |
| `FolderExists`        | Making a folder that is already there.                                                                                  |
| `InvalidFolderName`   | A folder name that cannot be made.                                                                                      |
| `GitFailed`           | A git step that failed, in plain words.                                                                                 |
| `WhereBlocked`        | A Where refused before git runs, with why and the Sessions in the way.                                                  |
| `SwitchNotConfirmed`  | Switching the main folder while idle Sessions there would see another branch, until the User agrees.                    |

### `./server`

| Export    | What it does                                      |
| --------- | ------------------------------------------------- |
| `default` | The Plugin Server on the real harnesses and disk. |

### `./fake`

| Export           | What it does                                                                                                                                                     |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fakeEdges`      | ai-toolkit's fake harnesses, a fake disk and a fake git; which harnesses are installed and which are signed out, the folders and the repositories may be chosen. |
| `fakeGit`        | Repositories kept in memory, whose next switch, worktree or rename can be made to fail, whole or half done.                                                      |
| `fakeServerWith` | The Plugin Server on `fakeEdges` with the options given.                                                                                                         |
| `fakeServer`     | The Plugin Server in fake mode: Claude Code ready, Codex signed out, Antigravity not installed.                                                                  |

### `./ui`

| Export    | What it does                                                                                                              |
| --------- | ------------------------------------------------------------------------------------------------------------------------- |
| `default` | The Plugin UI: the session list beside the page, a Session, a Project, the settings, and the Project picker, for the App. |

## Usage

### Set up a harness over the Plugin API

The server runs on its address against a fake Host API, on fake harnesses,
and keeps what is enabled in `PLUGIN_DATA`. Trimmed from
`src/tests/server.test.ts`.

```ts
const { code } = yield * codeAt(data);
const cards =
  yield *
  firstOf(
    code
      .Harnesses()
      .pipe(
        Stream.filter((all) =>
          all.every(({ found }) => found._tag !== 'Checking'),
        ),
      ),
  );
// Ready, SignedOut, Missing
yield * code.EnableHarness({ harness: 'claude' });
const reply = yield * code.TestHarness({ harness: 'claude' });
```

- `Harnesses` streams every card again on each change: while a check runs,
  each harness shows Checking.
- `EnableHarness` fails `HarnessNotReady`, with why, unless the harness is
  Ready; `TestHarness` fails `HarnessNotEnabled` until it is enabled, and
  `HarnessFailed` with the harness's own error.

### Run a Session: start, steer, answer, stop

From `src/tests/session.test.ts`, on the fake Claude Code, whose `question`
recording asks and waits for an answer.

```ts
yield *
  code
    .StartSession({
      id: 'session-one',
      project: project.id,
      where: { _tag: 'NewBranch', name: null, base: 'main', worktree: true },
      harness: 'claude',
      settings: { model: 'default', effort: null, permission: 'auto' },
      text: 'question',
      attachments: [],
    })
    .pipe(Stream.runCollect);
const [request] = yield * asked(code, 'session-one');
yield *
  code.Send({
    session: 'session-one',
    text: 'Also say hello',
    attachments: [],
  });
const question = ofType(yield * messagesOf(code, 'session-one'), 'question')[0];
yield *
  code.Answer({
    session: 'session-one',
    request,
    reply: { [question.items[0].id]: { choices: ['Blue'] } },
  });
```

- `StartSession` streams each step (here a new worktree, then the harness),
  then the Session with the id of its prompt; the Session's title and branch
  follow once its harness has written a title.
- The `Send` during the turn steers it and answers `null`; the steer shows
  where Claude took it. `Questions` streams the open request ids, and the
  Session shows `needsYou` until they are answered.
- `Stop` cancels; `Fork` at an `end` Message's id starts a new Session from
  there, and `Aside` keeps a side answer in the transcript.

### Page a Session from its end

From `src/serve/store/tests/records.test.ts`: records stored as they came,
read back a page at a time, newest first.

```ts
const pages: Array<ReadonlyArray<Message>> = [];
let before: string | null = null;
do {
  const page: MessagePage =
    yield * store.records.page([{ target, upTo: null }], before);
  pages.push(page.messages);
  before = page.older;
} while (before !== null);
const whole = join(pages.toReversed().flat());
```

- Each page holds at least `PAGE` Messages unless it is the oldest.
- Pages join with ai-toolkit's `join`, which mends text a page edge cut.
- A record that cannot be drawn shows as an error Message, never as a hole.
