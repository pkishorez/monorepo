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

It tells one story as two Kabuki trees with the same nouns
([ADR 0035](../../docs/adr/0035-a-plugin-tells-one-story-as-two-kabuki-trees.md)).
`src/contract/index.ts` is the Contract, put together from the files beside
it. The server's tree, in `src/server/actor-code/`, is **Code**: it keeps
every Project, Session, Raw Record and harness setting in the `code` Std
Table, through `Plugin.table`, so they survive a restart, and its Operations
are the Plugin API, which `serve.ts` maps one line each. It is a gate: while
**Opening** it marks a turn a stop left running as interrupted and queues
it to resume, and only once **Open** does it answer; when the table cannot
be read it is **Failed**, every Operation that waits fails with why, and
the Plugin's Status says so. Each harness is one
**Harness** child, **Checking**, then **Ready** or **Unready** as it is
found again on each round of checks. Only a Ready Harness has children: one
**Session** child per Session with a turn running, which drives the harness
and keeps each record it gives. Code gives them two Capabilities: **Store**,
their writes to the table, and **Turns**, how a turn went. A turn whose
harness stops being Ready ends `failed`, with why.

The services are the outside world: `disk` (folders, attachments, where
the harness programs are), `git` and `harnesses` (finding each harness and
driving it through `@kestack/ai-toolkit/harness/*`). The disk in fake mode
is a swap, kept in memory. `git` and `harnesses` have real ones and Fakes
with knobs: the git Fake keeps repositories in memory and can make its next
switch, worktree or rename fail (`FailNext`) or a folder have changes
(`SetChanged`); the harnesses Fake drives ai-toolkit's fake harnesses, with
Code's own recordings, and turns `Install`, `Uninstall`, `SignIn` and
`SignOut` per harness. `index.ts` serves on the real ones and `fake.ts`, the
`./fake` door, on the fake ones, so fake mode runs the same server
([ADR 0013](../../docs/adr/0013-fake-mode-runs-each-plugin-server-and-fakes-its-edges.md)).

The page's tree, in `src/ui/actor-code/`, uses the same nouns: the **Code**
page Provides a std-toolkit Replica of the Projects and Sessions per
Instance; **Sessions** lists them in the nested panel, the
**ProjectPicker** and its **FolderBrowser** open a folder as a Project, and
a **Session**, a **Project** (to start a Session in) and the **Settings**
are each their own page; the last two show each Instance's **Harnesses**.
`src/ui/page.tsx` is the page the App's PluginHost draws at
`/plugins/code`. `icon.svg` is its icon, shipped in its Package.

How folders open as Projects and how a new Session is put in its Where,
checks and undo included, is [docs/where.md](docs/where.md). How harnesses
are checked and enabled, how a Session runs, how its records are kept and
read, and how the UI shows it is [docs/sessions.md](docs/sessions.md).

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

| Export           | What it does                                                                                                                             |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `fakeWorld`      | The git and harnesses Fakes together, started from the options given, whose knobs DevTools can turn.                                     |
| `fakeServices`   | The services in fake mode: a world's Fakes, the real harnesses over ai-toolkit's fake programs, and a disk kept in memory.               |
| `fakeServerWith` | The Plugin Server on `fakeServices` with the options given, and with a seeded Session of as many turns as `long` asks.                   |
| `fakeServer`     | The Plugin Server in fake mode: Claude Code ready, Codex signed out, Antigravity not installed.                                          |
| `fakes`          | The Fakes `code.harnesses` and `code.git` at their defaults, the harnesses on fake mode's programs, for an App's `FakeWorld`.            |
| `fakeServerOver` | The Plugin Server over the harnesses and git a Layer built from `fakes` gives, with a seeded Session of as many turns as `long` asks.    |
| `FAKE_REPOS`     | The repositories fake mode starts with: `~/code/app` with branches, a remote and a worktree, and `~/code/site` with uncommitted changes. |
| `LONG_SESSION`   | The id of the seeded long Session.                                                                                                       |

### `./ui`

| Export    | What it does                                                                                                                                                    |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `default` | The Plugin page, made with `PluginUi.define` and `PluginUi.tree`: the session list beside the page, a Session, a Project, the settings, and the Project picker. |

## Usage

### Set up a harness over the Plugin API

The server runs on its address against a fake Host API, on fake harnesses,
and keeps what is enabled in `PLUGIN_DATA`. Trimmed from
`src/server/tests/server.test.ts`.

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

From `src/server/tests/session.test.ts`, on the fake Claude Code, whose `question`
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

From `src/server/db/tests/records.test.ts`: records stored as they came,
read back a page at a time, newest first.

```ts
const pages: Array<ReadonlyArray<Message>> = [];
let before: string | null = null;
do {
  const page: MessagePage =
    yield * records.page([{ target, upTo: null }], before);
  pages.push(page.messages);
  before = page.older;
} while (before !== null);
const whole = join(pages.toReversed().flat());
```

- Each page holds at least `PAGE` Messages unless it is the oldest.
- Pages join with ai-toolkit's `join`, which mends text a page edge cut.
- A record that cannot be drawn shows as an error Message, never as a hole.
