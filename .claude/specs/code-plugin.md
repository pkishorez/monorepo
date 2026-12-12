# The Code Plugin

The brief for building `code`, a Connect Plugin for real coding work, the
successor of the old Code app. Every decision here is settled with the
user; do not reopen one. If a step needs a decision this file does not
settle, stop and report it instead of guessing.

- Worktree: `/Users/kishorepolamarasetty/CAREER/MINE/monorepo-code`, branch
  `feat/code-plugin`. Work only there. Commit locally; never push, never
  open a PR.
- Words: `apps/connect/CONTEXT.md` (sections "Plugins", "bot", "code").
  Use those words in code, docs and commits. Root words: `CONTEXT.md`.
- Decisions: `apps/connect/docs/adr/` (0029: Raw Records, projected on
  read; projectors in ai-toolkit). Root ADRs: `docs/adr/`.
- The old app, for reference only (read, never copy wholesale): a snapshot
  of `main` at `/tmp/main-snapshot` — `apps/code` (UI; start with its
  `docs/kabuki-tree.md` and `CONTEXT.md`), `apps/connect/src/plugins/code`
  (its server), `foundation/toolkits/ai-toolkit` (old projection). If the snapshot is
  missing, recreate it: `mkdir -p /tmp/main-snapshot && git archive main
  apps/code apps/connect foundation/toolkits/ai-toolkit platform/web-platform | tar -x
  -C /tmp/main-snapshot`.
- The model for a Plugin: `apps/connect/plugins/bot` (Contract, Server,
  Fake, UI, Release Log) and the kit in `apps/connect/cli/src/plugin/`.

## Repo rules

- Every changeset bumps `patch`. Never name `code` (`apps/code`) in one.
  `@kestack/connect-plugin-code` is a different package and is fine.
- READMEs follow `docs/readme-conventions.md`.
- The Web Platform's new UI rules: `platform/web-platform/src/ui/README.md`
  and `composition.md`. Every piece has one purpose, is documented and
  shown on the docs site like its neighbours, and nothing Code-specific
  goes into the web-platform.
- Kabuki UI code follows the `kabuki-guidelines` skill; load it before
  writing UI Actors. Before committing, run the `simple-review` skill on
  what you built and fix what it finds.
- Commit style: `feat(<packages>): <one plain sentence>`, as in `git log`.
  End every commit message with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Tests, typecheck and lint for every package you touched pass before you
  commit (`pnpm -F <pkg> test`, the package's typecheck/lint scripts,
  `pnpm lint:vp`).

## What Code is

The user's flow, which everything optimises for: **open a folder → start a
Session → pick a harness → work.** While working: steer, stop, ask an
Aside, Fork. Everything else has a sensible default shown on one line and
changed in one tap.

### Storage and projection

- Every record a Coding Harness gives is a **Raw Record**, kept as it came
  in the Instance's SQLite (a `Plugin.table` StdTable), never changed.
- The UI draws **Messages**, a **Projection** of Raw Records made on read,
  one page at a time, by the projector of the harness that wrote them.
  Never stored.
- Projectors live in `foundation/toolkits/ai-toolkit` behind one abstraction every
  harness fills in (Claude, Codex, Antigravity). Storing and paging Raw
  Records is the Plugin's.
- Code writes its own records too (turn started/ended, errors, Asides) in
  the same store.
- Bot moves to this later, not now.

### Harnesses

- Claude Code, Codex and Antigravity, all through `foundation/toolkits/ai-toolkit`
  (`src/harness/{claude,codex,antigravity}`), which already does create,
  send (queue/steer), fork, respond, cancel, watch and models.
- Setup is per Computer, kept in that Instance's data. **None is enabled
  at first.** The settings screen shows one card per harness: found and
  signed in → Enable; found, not signed in → how to sign in on that
  Computer; not found → install hint. Enabled → a Test button runs a
  one-line prompt and shows the reply or error. A Computer with nothing
  enabled shows these cards first.
- One login per harness (whatever is on the Computer). No Harness Accounts.
- **Models**: a fixed, minimal list per harness plus "Default", no live
  fetching beyond what ai-toolkit gives cheaply.
- **Permission levels**: one central file in the Plugin Contract defines
  three levels — **Ask** (read-only/plan), **Auto** (the default), **Full
  access** — and maps each to every harness's native settings: Claude
  `plan` / `auto` (falling back to `acceptEdits` when the model has no auto
  mode; see `about().models[].autoMode`) / `bypassPermissions`; Codex
  `read-only` / `workspace-write` with auto-review / `danger-full-access`
  with approval `never`; Antigravity its ACP modes. A level a harness
  cannot do is hidden for it. UI and server read the same file.
- **Skills**: only the selected harness's, read from the folder the
  Session runs in. Changing harness drops chips the new one lacks.
- **System prompt**: v1 adds none; each harness keeps its own.

### Projects and Where

- A **Project** is a folder on one Computer. The Project picker lists
  Projects from every Computer, each row showing its Computer. The folder
  browser has a plain "Open this folder" button (the old one could not
  open a folder with a mouse).
- **Where** a Session runs, one line on the new-Session screen, default
  "main folder · <current branch>":
  1. **Here**: the main folder on its current branch.
  2. **Existing branch**: if it has a worktree → "Runs in its worktree
     `~/…` · safe", listing Sessions already using it. If not, choose
     **Open in a new worktree** (recommended) or **Switch the main
     folder** — blocked while a Session runs there or there are
     uncommitted changes; asks to confirm when idle Sessions there will
     see another branch.
  3. **New branch from [base]**: new worktree on by default; off = switch
     the main folder, with the same checks. A typed name, or empty =
     named from the title (`code/<slug>`).
     Git errors in plain words. A branch switch is undone if the start fails.
- No worktree cleanup, branch tree or project review in v1.

### Sessions

- Send starts a turn; send while running steers; an untaken steer becomes
  the next turn. Stop cancels.
- **Aside**: an "Ask aside" button, not a mode. Its own small input; the
  answer is kept in the transcript as a folded aside card (a Raw Record),
  marked as unseen by the harness. Never changes what the next send does.
  Built on a throwaway fork (as the old Ask was).
- **Fork** from a turn: shares everything before without copying.
  (Antigravity has no fork: hide Fork and Aside for it.)
- **Questions and approvals**: when a harness asks (a question or an
  approval), a Question panel replaces the input until answered (choices
  - free text), and the Session shows a "needs you" mark in the list.
- **Titles**: first line of the first message, then a short title written
  by the Session's own harness. No regenerate in v1.
- **Settled**: put away, kept whole; sending again un-settles.
- Image and file attachments. A context-fullness ring.
- **Startup sweep**: turns left running are marked interrupted and
  resumed once.

### The UI

- Look and feel: the Web Platform's new UI and the Connect App's own
  style. Same screens and flows as the old app, rebuilt cleanly — not its
  look, not its components.
- **The tree**, each level using only the one below:
  1. Device — per-browser view settings (Group by).
  2. Every Code Instance's replica of Sessions, on every Computer, joined
     into one list. Lists sync old → new (the std-toolkit replica way).
     **Only active Sessions are subscribed live**; Settled ones load when
     opened or when the Settled tab is shown.
  3. The session list.
  4. One Session, windowed.
     Settings follow the same path: Computer → its harness cards.
- **Session list**: flat, newest activity first, each row title ·
  Computer · Project, "needs you" mark. Group by None / Computer / Project
  (per browser). A Settled tab swaps the list. Settle by swipe (touch) or
  menu, with Undo.
- **New Session screen**: Project name, the Where line, the prompt editor
  with a harness · model · permission chip and Send; the cursor is in the
  editor on arrival.
- **Model picker**: one popover, nothing to step through. Models grouped
  by enabled harness (one click picks model and harness); effort and
  permission as small segmented controls below, visible at once, applied
  immediately. Closing keeps what was picked. Remembered per Project,
  falling back to the last choice anywhere. Mid-session the model, effort
  and permission may change; the harness may not. On touch, the same
  content in one Drawer, no Sheet on top.
- **No auto-scroll, ever.** On send, the user's message moves near the top
  of the screen with space below, and the reply fills downward. The view
  never moves by itself; a jump-to-bottom button shows whenever not at the
  end.
- Dropped: Vim Mode, `use-keys` and every keyboard layer, the old Btw
  mode, Smart Input and device preferences beyond Group by.

### Speed

- A Session opens at its end with one page; older pages load on scroll up;
  turns far out of view are unmounted (memory stays flat on a 2,000-turn
  Session).
- Switching Sessions must feel instant: keep the latest page of the last
  ~10 opened Sessions in memory, fetch a Session's tail as soon as its row
  is visible, stop the previous Session's work at once on switch.
- Markdown parses per block; streaming re-parses only the last block.
- Code highlighting with **Lezer** (CodeMirror's parser; no Shiki),
  languages loaded lazily, highlighted only on screen and only once its
  block has finished streaming.
- Long tool output stays folded and loads its full text when opened.
- No on-disk browser copy of Sessions in v1.

### Later (not v1)

Worktrees list, branch tree and project review; Handover between harnesses
and Computers; the built-in MCP and system prompt; voice; keyboard
shortcuts; Background Jobs; several logins per harness; regenerating a
title; Bot on Raw Records and the chat block.

## Steps

One agent per step, in order. Each reads this file and the handoff notes
of the steps before it, does only its step, and ends by: appending its
handoff note under "Handoff log" (≤ 20 lines: what it built, where, the
names/types the next steps use, known gaps), committing, and reporting.

1. **Reading UI** (web-platform `src/ui`). Components: tooltip,
   collapsible, segmented-control, copy-button (wrapping `@ui-sdk/react`
   where it has one). A Lezer highlighter. Blocks: `code` (highlighted
   source and a diff view — what a tool call shows) and `markdown`, moved
   out of the deprecated UI's markdown viewer, keeping the
   user's styling and visual hierarchy exactly (the "calm Markdown" work),
   code via the `code` block, images opening in the Gallery, inline video,
   per-block parsing kept. Bot switches to the new Markdown. Docs-site
   pages for each, like the neighbours.
2. **Chat block** (web-platform `src/ui/blocks/chat`). Message, the
   "writing" indicator, the windowed transcript (opens at the end, pages
   upward through a callback, unmounts far-off items, no auto-scroll, a new
   user message placed near the top with space below, jump-to-bottom
   button), the composer shell (an editor slot, attachments slot, a chip
   slot, send/stop). Generic: knows nothing of harnesses.
3. **Prompt editor** (web-platform `src/ui/blocks/prompt-editor`).
   CodeMirror: plain text, caret triggers (such as `/`) that open a picker
   at the caret and insert atomic chips, paste and drop of text and files,
   an attachments callback. Knows nothing of skills or harnesses.
   — After step 3 the orchestrator checks tests, typecheck and lint.
4. **Projectors** (`foundation/toolkits/ai-toolkit`). One projector abstraction and
   the Message types (text, reasoning, tool calls with a kind and their
   results, sub-agents, questions/approvals, usage and turn ends);
   projectors for Claude, Codex and Antigravity, tested on the toolkit's
   fake recordings. A door of its own, documented in the toolkit's docs.
   — Check.
5. **Server: base** (`apps/connect/plugins/code`, package
   `@kestack/connect-plugin-code`, shaped like bot). The package, the
   Contract (the whole Plugin API, sketched for steps 6–7 too), the
   central permissions file, the Raw Record store with paging, session
   list replicas (only active Sessions live), harness detection, enabling
   and Test, Fakes for harness processes (ai-toolkit's fakes) and the
   disk, Release Log scaffold, registration in fake mode.
6. **Server: Projects and Where**. Opening and creating folders (never
   outside home), Projects, git branches and worktrees with every check
   above, plain-word errors, undoing a failed switch, a git Fake.
7. **Server: Sessions**. Turn order, steer, stop, Aside, Fork, Questions
   and approvals, titles, attachments, the startup sweep; a fake-mode test
   of a whole Session. — Check.
8. **UI: frame and list**. Register the Plugin UI in the App
   (`apps/connect/cloud/src/app/logic/shared/plugins.ts`), the tree above,
   the session list, opening a folder, Computer settings with harness
   cards.
9. **UI: new Session**. The Project page: Where picker, model picker,
   prompt editor with the harness's skills, attachments.
10. **UI: Session page**. Transcript with tool-call kinds and the
    sub-agent view, Aside, Fork, Question panel, context ring, steer and
    stop; the speed work on switching.
11. **Verify**. Drive the App in fake mode in a browser; measure switching
    and scrolling on a generated 2,000-turn Session and fix what is slow;
    `simple-review` and `kabuki-guidelines` review of the whole Plugin;
    add the Release Log entry (`pnpm release:plugin code "<line>"`).
    — Check.

## Handoff log

<!-- Each step appends its note here. -->

### 1. Reading UI — done

- Components (`@kestack/web-platform/ui/components/<name>`): `tooltip` (Tooltip, TooltipTrigger, TooltipContent, TooltipShortcut), `collapsible` (Collapsible, CollapsibleTrigger — a quiet line with a chevron, `chevron={false}` — CollapsiblePanel, `keepMounted`), `segmented-control` (SegmentedControl `size="default"|"sm"`, SegmentedControlItem; draws its own pill), `copy-button` (CopyButton `text: string | () => string`, `label`, optional words as children; Button props pass through).
- Block `ui/blocks/code`: `<Code language streaming copy>{source}</Code>`; `<Diff before after | patch language streaming />`; data: `diffLines`, `hunksOf` (3 lines around), `parsePatch`, `countOf`, types `DiffLine {kind, text, before?, after?}`, `DiffHunk`; `languageOf(name | ext | filename)`.
- Lezer highlighter in `blocks/code/shared/` (`@codemirror/language-data` + `@lezer/highlight`): parsers load lazily, code highlights only once near the screen (IntersectionObserver, 400px) and not while `streaming`; >100k chars stays plain.
- Block `ui/blocks/markdown`: `<Markdown streaming block from onLinkClick className>`; `blocksOf`/`listsApart` kept; calm styling unchanged; code via Code (last block plain while streaming); images open in a Gallery per Markdown; an image whose URL ends .mp4/.webm/.mov/.m4v/.ogv is an inline `<video>`.
- The deprecated UI's markdown viewer deleted (Bot was its only user). Bot uses `Markdown` (streaming on its last run) and CopyButton; video's CommandBlock and connect-cloud's own CopyButton replaced by CopyButton.
- Docs pages: copy-button, segmented-control, tooltip, collapsible, markdown, code (apps/docs/src/client/views/web-platform/articles/...).
- Decisions: code colors are GitHub's via `light-dark()` CSS vars on the code box (no new tokens, no `dark:`); Markdown's prose palette now reads `var(--foreground)` etc. so a `data-ui-theme` region draws right; `ui/styles.css` adds `@plugin '@tailwindcss/typography'`; the mono test exempts `blocks/code/`.
- Gaps: Diff is unified only, no expanding of left-out lines; one Gallery per Markdown (a transcript-wide gallery is step 2/10's call); CopyButton has no Tooltip.

### 2. Chat block — done

- Block `@kestack/web-platform/ui/blocks/chat`: `Transcript`, `Message`, `MessageActions`, `Writing`, `Composer`, `ComposerTextarea`. Docs page `apps/docs/.../web-platform/blocks/chat` (2,000 generated messages paged 50 at a time, a streaming reply, the composer with attachments and chips).
- `<Transcript items keyOf hasOlder onOlder pinned label>{draw}</Transcript>`: generic, caller draws each item (keep `draw` a stable function; rows are memoized on item + draw). Fills a bounded flex column; give it a `key` per Session. `onOlder` returns its Promise (asked once per first key; again only if it rejects). `pinned` = key of the message the person just sent; only a change after first draw moves the view.
- How it works (`blocks/chat/transcript/`): own code, no dependency. One anchor (top-visible item + offset) set by every reader scroll; after any draw/resize/prepend the view is put back to it; `overflow-anchor` off. Unmeasured items are padding at a guess (mean of measured, refreshed only when items come or go). Draws the view ±1 screen, redraws only when that band leaves ±0.5/2 screens (`window.ts`, tested). Pin: room under the pinned message so it sits 16px from the top; the reply fills it.
- Why not @tanstack/react-virtual (in the catalog, used by devtools): it positions absolutely and leaves prepend-without-jump, the pin room and open-at-end-with-dynamic-sizes to the caller; one anchor rule covers all three here, in flow layout, tested in jsdom with a hand-made layout (`tests/transcript.test.tsx`).
- `Composer` is a form: `onSend(form)`, `running`/`onStop`, `sendDisabled`, `stopDisabled`, `reason` (off + why), `attachments`, `chips`, labels; form props pass through. Another editor (step 3) submits with `form.requestSubmit()`.
- Message spacing: a user message starts a turn (more room above), set by the transcript via `data-from`.
- Bot: thread and composer now use the block; `sentOf` selector pins its last send; its `useMedia` went (unused). Verified in the Connect App in fake mode.
- Gaps: iOS momentum may stop when an item above the view is measured mid-fling (scrollTop is set); not tried on a device — step 11 should. No keyboard shortcuts for jump. Transcript-wide Gallery still not done.

### 3. Prompt editor — done

- Block `@kestack/web-platform/ui/blocks/prompt-editor`: `PromptEditor`, `PromptAttach`; types `PromptTrigger`, `PromptItem`, `PromptChip`, `PromptEditorHandle`. Docs page `apps/docs/.../web-platform/blocks/prompt-editor` (in the Composer with a `/` skills trigger, the paperclip, a 2,000-line draft).
- `<PromptEditor name="prompt" label placeholder defaultValue triggers onFiles wholePage onChange disabled autoFocus ref />` goes in `Composer`'s children. Its text reaches the form's data under `name` (a hidden field set on submit/`formdata`, never per key); `form.reset()` empties it. Enter: as `ComposerTextarea` (mouse sends, Shift+Enter line; touch Enter line; Cmd/Ctrl+Enter sends).
- `PromptTrigger = { char, kind, label, items: PromptItem[] | (query, signal) => Promise<PromptItem[]>, chip?(item) => { label, text } }`; `PromptItem = { value, label, description?, keywords? }`. Keep `triggers` stable. Default chip: shows and sends `${char}${label}`.
- Handle: `focus()`, `text()`, `insert(text)`, `clear()`, `chips()` → `{ kind, value, label, text }[]`, `dropChips(keep)` (takes the chip and its text out — step 9 calls it when the harness changes).
- Files: paste/drop on the editor → `onFiles(files)`; `wholePage` takes paste/drop anywhere but other fields (text goes in at the caret); `<PromptAttach onFiles accept? label?>` is the paperclip for the Composer's `chips`. The caller shows attachments (Composer's `attachments` slot) and decides limits.
- How: `editor/` (CodeMirror: `view.ts` keys/theme/files, `chips.ts` atomic decorations, `adapter.ts` UI SDK `TextEditorAdapter`) is a dynamic import; `ComposerTextarea` stands in until it loads and hands over text, caret and focus. The picker is UI SDK's `TriggerMenu` (`@ui-sdk/react/trigger-menu`) through that adapter, drawn with `POPUP`/`ITEM`. Added deps `@codemirror/{view,state,commands}`.
- Decisions: plain text has nothing to highlight, so step 1's Lezer highlighter is not used here; no fading insert highlight (motion rule "when in doubt, don't animate"); chips only from a pick (typed `/review` stays text); a chip whose text is edited is dropped, its text kept.
- Gaps: undo of a chip pick restores text, redo brings the text back without the chip; not tried on a real touch device (step 11); `onChange` stringifies the whole text per edit, so use it sparingly.

### 4. Projectors — done

- Door `@kestack/ai-toolkit/projection` (`foundation/toolkits/ai-toolkit/src/projection`, README there): `claude`, `codex`, `antigravity` (each a `Projector`: `project`, `answer`, `requestId`, `isDelta`), `join`, `MessageSchema`, `ReplySchema`; types `Message`, `Part`, `Tool`, `ToolKind`, `Result`, `Question`, `Item`, `Choice`, `Reply`, `Entry`, `Context`, `Usage`, `FileEdit`, `Todo`, `Image`.
- Input: the harness's own `Out` elements as stored. `project(entries, { session, limit? })`, entries `{ id, at, record }` oldest first, `session` = the native id of the Session the records came from. One record → at most one Message, `id` = record id. No other carried state.
- Message `{ id, at, agent: string | null, role, parts }`. Parts: `prompt` (steers only, `steered`; the main prompt echo is not projected — Code shows its own turn-started record), `text`/`reasoning`/`chunk` (`stream`), `tool` (kinds read, edit {files: before/after or patch}, command, search, web, agent, todo, question, mcp, other), `result` (`call`, may carry `agent`/`files` that complete the call), `question` (`request`, `call`, `kind: approval|question`, `items` with choices, `multiple`, `other`, `secret`), `plan`, `context` {used, size} for the ring, `end` {status, error, usage}, `error`, `notice`.
- Linking is by ids, matched when drawing: result→call; sub-agent Messages carry `agent` = the call's `agent` (Claude: the call id; Codex: the spawned thread, on the spawn's result). A call is older than all that points to it, so newest-first paging never leaves a dangling link visible.
- Streaming: chunks join and are dropped once their whole block comes, inside a page; `join([...older, ...loaded])` does it across a page edge. `isDelta` marks Claude/Codex records a later record repeats (store them only while streaming if you like); Antigravity chunks are its only text — keep them.
- Questions: open while the request is in `Live.requests` (`requestId(request)` matches the part's `request`). The UI sends a `Reply` (`{ [itemId]: { choices, text? } } | null`); the server calls `answer(nativeRequest, reply)` and the harness's `respond`. Unanswerable Codex requests (dynamic tools, auth, legacy) project nothing and `answer` gives `undefined`.
- Output and file contents are cut at `limit` (4000) with `truncated`; re-project the one record with a big `limit` for the full text.
- Decisions: projection lives beside `src/harness` (monoverse exception lets projectors import harness `contract/` types only); the main prompt echo is skipped; tool snapshots are not folded — later info rides on the result.
- Gaps: Antigravity sub-agents only marked by `sessionId` (no recording links them to a call); Codex command output streams only at completion; no recording of Codex MCP elicitations or permission grants (shapes from the protocol types).

### 5. Server: base — done

- Package `apps/connect/plugins/code` (`@kestack/connect-plugin-code`; doors `./api` = `src/plugin.ts`, `./server`, `./fake`). Contract in `src/contract/`: `harnesses.ts` (`HARNESSES`, `MODELS` Default first, `EFFORTS`, `FORKS`, `Found`, `HarnessCard`), `permissions.ts` (the central file: `LEVELS` ask/auto/full, `PERMISSIONS` per harness, `levelsOf`, `claudePermission(level, autoMode)`), `projects.ts` (`Project`, `FolderListing`, `Branches`, `Where`), `sessions.ts` (`Session`, `Settings`, `Attachment`, `MessagePage`, `StartStep`, `PAGE`), `errors.ts`. `CodeApi` = `HarnessesApi.merge(ProjectsApi, SessionsApi)`.
- Built (step 5): `Harnesses` (stream of cards), `CheckHarnesses`, `EnableHarness`, `DisableHarness`, `TestHarness`, `Projects` (replica feed), `Sessions` (replica, active only on a fresh cursor), `SettledSessions` (latest first, 50), `Session`, `Messages` (page from the end; `older` = record id to pass as `before`), `LiveMessages` (records after a record id, projected), `Settle`, `Unsettle`.
- Not built (die "X is not built yet", in `src/serve/serve.ts`): step 6 `ListFolder`, `CreateFolder`, `OpenProject`, `Branches`; step 7 `StartSession`, `Send`, `Stop`, `Questions`, `Answer`, `Aside`, `Fork`, `Skills`. Change their payloads freely; the sketch is mine.
- Server `src/serve/`: `store/` (one `Plugin.table` `code`: `RawRecord {session, writer: harness|'code', record: JSON text, at}` keyed by a ULID id; Sessions, Projects, HarnessSetting), `harnesses/` (detect, enable, Test), `projects/`, `sessions/`; each gets the store from `serve.ts`. Step 7 writes records with `store.records.append(session, writer, out)` (Errors keep `message`) and Sessions with `store.sessions.insert/update`; Code's own records (`store/records/own.ts`: `prompt`, `error`, `notice`) project there — add Aside/turn records to it.
- Edges `src/edges/`: ai-toolkit's Claude/Codex/Antigravity Layers and a `Disk` (`find(command)` on PATH, `scratch` folder). Step 6 grows `Disk` (list/create folders, home) and adds a git Edge, each with a fake. Fake mode default: Claude ready, Codex signed out, Antigravity missing (`fakeServerWith` picks).
- Registered in `apps/connect/cloud/src/fake.ts` (server + seeded `default` Instance). Release Log has a first scaffold release; every later build differs, so step 11's `release:plugin` adds the real line.
- Decisions: Antigravity has no Full access (none of its ACP modes skips asking) and no cheap sign-in check (found = Ready; its Test tells); Claude counts as signed in with an email, a plan or a non-firstParty provider (an API-key-only login shows SignedOut); fixed model lists taken from the toolkit's recordings; a fresh replica (`'>': null`) gets active Sessions only, then every change.
- Gaps for 7: a Fork's page must read the parent's records before its point (page only reads one Session; projector `session` = that Session's `native`); `isDelta` records are kept; `needsYou`, titles and the sweep are not done.

### 6. Server: Projects and Where — done

- Built: `ListFolder`, `CreateFolder`, `OpenProject` (one Project per real folder), `Branches`, in `src/serve/projects/` (`folders/`, `where/{branches,prepare,words}.ts`). Rules, checks and undo: `docs/where.md`.
- Edges: `Disk` grew `home`, `worktrees` (`<PLUGIN_DATA>/worktrees`), `look`, `folders`, `make`; new `Git` Edge `src/edges/git/` (`read` → `GitState`, `switchTo`, `addWorktree`, `removeWorktree`, `dropBranch`, `renameBranch`, `isBranchName`; `GitError.kind` sorted from git's English, `detail` only logged). `fakeGit(repos)` (also in `./fake`): `failNext(step, kind, half)`, `setChanged`, `calls`, `read`. Fake mode: `~/code/app` (worktree on `feature/login`, remotes) and `~/code/site` (changed).
- **For step 7**: `projects.start({ project, where, session, confirmed }, report, start)` — plans and checks, runs the git step reporting `StartStep` `Step`s through `report`, then runs `start(prepared)` with `Prepared { folder, branch, unnamed }`; if the step or `start` fails or is interrupted, it undoes the switch/worktree/new branch. Holds a per-repository lock until `start` ends, so `start` must insert the Session as `running` before returning. When `unnamed`, call `projects.nameBranch(session.folder, session.branch, title)` once the harness's title comes; store the name it returns. `serve.ts` must build `projects` before sessions to pass it in.
- Contract changes: `Branch {name, remote, worktree, sessions}`; `Branches.Git` adds `empty`; `Branches` may fail `FolderNotFound`; `WhereBlocked {why, sessions}`; new `SwitchNotConfirmed {branch, sessions}`; `InvalidFolderName {name, why}`; `StartSession` gets `confirmed?` and errors `FolderNotFound`, `SwitchNotConfirmed`.
- Decisions: only active (not Settled) Sessions count as using a folder, and a Settled one while it still runs; a Session belongs to the innermost worktree holding its folder; new files count as uncommitted changes; a remote branch is listed only while no local branch has its name, and picking `origin/x` makes local `x` following it (a local `x` following something else is refused); worktree folder `<worktrees>/<project id>/<session id lowercased>`, in the Project's sub-folder; an unnamed branch is `code/<session id>` until `nameBranch` (skipped once it follows a remote); confirming idle Sessions is a `confirmed` flag, the server refuses without it.
- Gaps: no `git fetch` (remote branches are as last fetched); no check that a Project's folder is still there beyond `FolderNotFound` on use; no Project removal; Windows paths not handled (serve uses its own POSIX paths, since it runs in the tab in fake mode).

### 7. Server: Sessions — done

- Built in `src/serve/sessions/`: `drive/` (one `Driver` per harness over ai-toolkit: create, send queue/steer, fork, aside, cancel, questions via `watch`, answer via the projector, live settings, skills), `read/` (list, pages through the `forkedFrom` chain, `forkPoint`), `run/` (`turns.ts` turn order, `prompts.ts` attachments/titles, `sweep.ts`, `run.ts` the calls). Rules: `docs/sessions.md`. No "not built yet" remains.
- UI-facing calls: `StartSession` streams `Step`s (`switchingBranch`/`makingWorktree`, `startingHarness`) then `Started {session}` once the harness gave its native id; a harness that cannot start fails `HarnessFailed`, the Session removed and the Where undone. Title (first line, then the harness's ≤6 words) and a `code/<id>` branch rename arrive later through the `Sessions` replica.
- `Send {session, text, attachments, settings?}` (no `id` any more) answers the prompt record's id when it starts a turn (use it as the transcript's `pinned` key), `null` when it steers or waits behind a Stop. A steer shows where taken (a `prompt` part, `steered: true`). Settings change model/effort/permission; Send un-settles.
- `Stop` → Void; state ends `cancelled`. Untaken steers and sends made while stopping become the next turn. States: `idle | running | failed | cancelled | interrupted`.
- `Questions {session}` streams the open request ids (never ends); `needsYou` follows in the replica. `Answer {session, request, reply}`: `request` = a `question` part's `request`; `QuestionNotAsked` when no longer open.
- `Fork {session, id, at}`: `at` = the id of a Message with an `end` part (a harness `Ended` record). Answers the new idle Session; its first `Send` forks the harness. `Messages` of a Fork includes its original's Messages up to `at`; `LiveMessages` follows only its own records. `NotForkable` for Antigravity or a bad point.
- `Aside {session, text}` (no `id`) → Void once answered; the answer comes as a Message with an `aside` part `{question, answer, error?}` (new in ai-toolkit's `PartSchema`, made only from Code's own record). Fails `NotForkable` (Antigravity, nothing sent yet) or `HarnessFailed` (record kept with `error`).
- `Skills {project, harness}`: Claude's non-built-in commands, Codex's enabled skills, Antigravity's commands only while a Session of it is live in that folder (else empty).
- Context ring: from the projector's `context` parts; nothing server-side.
- Attachments: `data` is base64; saved under `<PLUGIN_DATA>/attachments/<session>/`; PNG/JPEG/GIF/WebP sent as images (kept inline in the prompt record), other files named by path in the text and shown as "Attached file: <name>".
- Sweep at start: a `running` Session gets an own `interrupted` record (projected `end` failed, error "Cut off: …"), state `interrupted`, and is resumed once with a plain-words prompt.
- Tests: `src/tests/session.test.ts` (whole Session on fake Claude incl. restart sweep; attachments; Antigravity has no Fork/Aside).
- Decisions: the Aside answer is an `aside` part in ai-toolkit's Message schema (precedent: Code's own `prompt` part); untaken steers are joined into one next prompt; titles use the Session's harness with its default model; a steer before the turn's first `Started` waits for it.
- Gaps: real harnesses untried (fakes only); a Session whose start is cut before `Started` is not resumed (no native id); no retitle; Antigravity skills empty until a Session of it runs.

### 8. UI: frame and list — done

- Package door `./ui` (`src/ui/index.ts`, `PluginUi.make(CodePlugin, …)`, replicas `CodeReplica` + `CodeDevice`); registered in `apps/connect/cloud/src/app/logic/shared/plugins.ts`. Root Actor `src/ui/actor-code/` (`Code`, a `Page.define` at `/plugins/code`).
- The tree in the folders: 1. Device = `logic/shared/shape/device.ts` (`CodeDevice` keyless replica, local `prefs` Collection: `groupBy`); 2. Instances = `shape/replica.ts` (`CodeReplica` keyed `<computer>/<name>`: `sessions` from the `Sessions` feed, so active only, and `projects`; `codeAt(key)`, `plainly`, `failedOf`, `ListedProjects` joined read); 3. `children/actor-sessions/` (the list: `ListedSessions` joined read, Active/Settled tab, Group by menu, rows title · Computer · Project with StatusDot and a "needs you" Badge, Settle by `SwipeRow` or row menu, Undo line for 6 s, Settled tab via `SettledSessions` on request, Unsettle from it); 4. `session/` (step 10).
- Pages (`logic/shared/shape/pages.ts`): `Session` `/:computer/:name/sessions/:session` → `session/page.tsx` + `session/actor-session/` (STUB: reads its `SessionRow`, draws title only — step 10 replaces its view/logic); `Project` `/:computer/:name/projects/:project` → `project/actor-project/` (STUB for step 9: reads `ProjectRow`; shows its Computer's harness cards first while `anyEnabledOf` is false, else an Empty where the new-Session screen goes); `Settings` `/settings` → `settings/actor-settings/` (one `Harnesses` per Instance). Routes: `sessionRouteOf`, `projectRouteOf`, `settingsRoute`, `openSessionOf` in root `logic/shared`.
- `children/shared/actor-harnesses/` (one Computer's cards: Enable / Disable / Test with reply or error / Look again; exports `anyEnabledOf`). `children/actor-project-picker/` (Drawer: Projects of every Computer, "Open a folder" per Computer → `children/actor-folder-browser/`: Up, filter, Create folder, "Open this folder" → `OpenProject` → emits; root pushes the Project route).
- Cache seam: capability `capabilities/tails/` (`Tails`, key `Code/capability/Tails`, provided by the root): `ahead({key, session})` fetches `Messages({before: null})` in the background (2 at once) unless kept or on its way; `open(at)` → `MessagePage` kept, on its way or fetched now, marked opened; `keep(at, page)` for the open Session's newer last page. Two pools (`real/pools.ts`): last 10 opened, plus 10 fetched ahead that never push out an opened one. The list sends `RowsSeen` (IntersectionObserver, 200px margin, once per row per mount) → Command `fetchAhead` → `Tails.ahead`. One `SessionAt` Schema in root `shape/pages.ts`. Step 10: the Session Actor `requires: [Tails]`, calls `open` first, `keep` as it pages/streams.
- Decisions: Undo is an inline line in the list, not a toast (the App mounts no `Toaster`); Group by kept in a local replica Collection (as video's prefs); harness cards drawn as List rows; Settled tab reads 50 per Instance (no "older" paging); rows show no time (room for Computer · Project).
- Gaps: swipe not tried by touch gesture (only rendered on a phone viewport; `SwipeRow` is todos' recipe); no Settled paging; the open Session isn't moved away from when settled; fake mode seeds no Sessions (checked with a temporary seed, not committed).

### 9. UI: new Session — done

- Project page `project/actor-project/` (replaces the stub): `logic/` (shape, `selectors/{page,where,send}.ts`, updates, commands, workers), `view/` (`view.tsx`, `composer.tsx`, `where/{line,picker}.tsx`). Its own `Harnesses` stream; the shared harness cards Child only `while: noneEnabled`. Branches read on arrival and on each Where open.
- **Model picker for step 10**: `actor-code/view/shared/model-picker/` (door `view/shared/index.ts`): `<ModelPicker cards choice onChoice harnessLocked? disabled? />`. `cards` = the enabled `HarnessCard`s (their `models`), `choice: Choice` = `{harness, model, effort, permission}` (root `logic/shared`, `Choice`), `onChoice(choice)` fires on every pick (applied at once). `harnessLocked` shows only `choice.harness`'s models. Popover under a mouse, one Drawer on touch (`(pointer: coarse)`). Levels from `levelsOf`; a pick runs `fitChoice(wanted, enabledCards)` (root selectors), which keeps what the harness can do and falls back (Default model, null effort, Auto). Effort `null` = harness default, shown as nothing pressed (no way back to null once picked).
- Remembered: `CodeDevice` gained collection `chosen` (entity `Chosen` = `Choice` + `id`), ids `<key>/<project>` and `CHOSEN_LAST`; the Project's `remember` Command writes both.
- Start: `SendAsked {text}` → `name` Command (ULID) → `Confirming` (main folder switch with idle Sessions, or server `SwitchNotConfirmed`) or `Starting`; worker `start` streams `StartSession`, steps replace the Where line; `Started` → `Router.push(sessionRouteOf({key, session, sent}))`.
- Contract changes: `StartStep.Started` adds `prompt` (the first prompt record id); `Branches.Git` adds `home` (for `~/…`). `SessionPage` has query `sent?` — step 10 reads `props.query.sent` for the Transcript's `pinned`.
- Skills: `/` trigger from `Skills`; chips insert `/name` (Claude, Antigravity) or `$name` (Codex — assumed its skill syntax); `dropChips` keeps chips the new harness's list has, once that list is read.
- Attachments: paperclip, paste, drop (`wholePage`); read to base64 in the composer; over 10 MB refused with a line.
- Checked in fake mode (desktop 1280px; iPhone 14 with touch via Playwright): cards first, enable, picker, Where picker, new branch + file, steps, Session route with `sent`, choice remembered on return.
- Gaps: the chip trigger isn't lifted above the popover's dim (the Composer's stacking); no skills seen in fake mode (fake Claude has none); Where block/confirm checked by tests only.

### 10. UI: Session page — done

- `session/actor-session/` (replaces the stub): `logic/` (shape, `selectors/{page,window}.ts` + `selectors/items/` (Messages → transcript items, work words), updates, `commands.ts` send/stop/askAside/fork/answer, `workers.ts` open via `Tails.open`, live, questions, cards, skills, older, whole), `view/` (`view.tsx`; `dock/` composer, Question panel, Aside popover, context ring; `transcript/` items, `item/work/` folded run, `step/` call kinds and ANSI output, sub-agent Dialog `phone="drawer"`). `page.tsx` passes `sent` as Input → `model.pinned`; `Sent` re-pins on the prompt id.
- Items: prompt, text (Markdown, streaming for chunks), work (reasoning + calls + asked, results and sub-agent Messages linked by id), plan, aside, end (Copy, Fork on completed ends; hidden for Antigravity with Aside), notice. A work run is keyed by the item after it (`work:tail` while last = live); `itemsOf(messages, whole, before)` reuses unchanged items, so a token redraws only the last row.
- Model holds the window (`{messages, older, newest}`) in a `Schema.declare` list: Kabuki checks the whole Model on each update, and a full Message decode per token was too slow. `Tails.keep` gets the last 100 Messages after each live batch.
- Contract: `MessagePage.newest`, `LiveMessages` → `LiveBatch {messages, newest}` (chunks joined into one Message hid the last record id), new `WholeMessage {session, id}` (re-projected with `WHOLE` = 1M chars, through the Fork chain).
- `view/shared/prompt-composer/` (`PromptComposer`, moved from the Project page, now with `end`, labels, `editor` ref); Project uses it too.
- Fake: `fakeServerWith({ long: n })` seeds `LONG_SESSION` (cloud fake: 2,000 turns, both Computers); fake Claude recording `stream` (ai-toolkit `{ wait }` entry) streams a reply; `question`/`permission` ask.
- web-platform Transcript: a scroll the browser cuts because the view grew is no longer taken as the reader's (pin lost when the Question panel closed). Tested.
- Measured (fake, dev build, DevTools on): switch between Sessions 42–90 ms to the new transcript drawn, one commit, no skeleton; older page 10–17 ms, DOM stays ~6 rows deep into 12 pages; streamed reply: 128 updates → Session body 130 renders, items 139 (last row only), list 2, dock 5.
- Decisions: Stop is its own button beside Send (Composer's Send stays for steering); a mid-Session model pick is kept in the Session model and sent with the next `Send`, not remembered per Project; Fork shown only on completed turn ends.
- Gaps: on the first open after a page load the view lands 36 px above the end (jump button shows; cause not found, not from focus or resizes); the sub-agent drawer shape not seen (emulation has a fine pointer); Asides and Forks checked in fake mode only; no transcript-wide Gallery (one per work run/prompt).

### 11. Verify — done

- Driven in fake mode (Playwright, 1280px and iPhone 15 with touch): cards, Enable, Test, folder browser, every Where choice (Here, worktree branch, blocked switch with uncommitted changes, switch with the idle-Sessions confirm, new branch), start, stream, steer, Stop, a question answered, Aside, Fork, Settle by menu and swipe, Undo, Settled tab, Unsettle, Group by, switching, the 2,000-turn Session, the sub-agent drawer.
- Measured (dev build): switching 32–61 ms to the new transcript; cold page load to transcript 0.83–1.6 s; scroll from the end to turn 1 of 2,000: 11–17 rows mounted throughout, ~550 DOM nodes, frames p95 17 ms (8 of 1,072 over 50 ms, on page arrivals), JS heap 49 → 69 MB (the loaded Messages; the DOM stays flat); streaming a reply: 0 long tasks, every frame ≤ 17 ms.
- iOS fling: in emulation flings run on, but the Transcript writes `scrollTop` 2–5 times per fling (items measured above the view, older pages arriving). WebKit may stop momentum on each; untested on a device. A fix would absorb measuring corrections into the top padding instead of moving the scroll.
- Real harnesses, once each through `serveCode` with the real Edges (throwaway repo, Ask): Claude, Codex and Antigravity all start, store Raw Records (18/29/19 + Code's prompt) and project to prompt · text · context · end. Antigravity's Ask (plan mode) writes a plan instead of answering, as designed. No projector or driver bug found.
- Fixed: 36 px open offset (the prompt editor host collapsed during the CodeMirror hand-over: `min-h-control`); popover triggers never lifted (App Shell frame and DevTools dock wrapper had `isolate`); model picker gets a Default effort; redo of a chip pick (chip effects in history via `invertedEffects`); Aside's nested `<form>` sent the page as a GET; Session subtitle showed the worktree folder, now the Project name; Project page asked an unreachable Computer on a fresh load; model chip shrinks on a phone (Aside hid under Send); sign-in hint wraps as one sentence; Claude `about().account.apiKey` counts as signed in.
- Confirmed: Codex skills are `$name` in text (Codex's own prompts; the protocol also has a `skill` UserInput).
- Released: code (placeholder replaced), and bot and video again (their server builds take in ai-toolkit).
- Reviews: monoverse and kabuki lint clean; folder shape follows bot's. Not changed: `serve/store` (6 parts) and `edges` (6) are crowded levels; Group by's menu stays open after a pick (UI SDK radio items); Codex keeps a turn's effort after going back to Default mid-Session (null is not sent).
