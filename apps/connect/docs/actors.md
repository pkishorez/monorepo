# Every changing thing is one Actor's

Connect's hard parts are being moved onto Kabuki Actor trees. This is the
brief: the rules, what Kabuki gives, what was wrong, and the work packages.

## The rules

1. **One writer.** Every piece of state that changes over time (a row, a
   status column, a Ref, a Map, a file) has exactly one owning Actor. A
   service's `real/` keeps no `Ref`, `SubscriptionRef`, Map or module-level
   `let` of lifecycle; only caches of data that never changes, named `*Cache`.
2. **Lifecycle is States.** No `starting / pending / busy / closing` flags in
   a Model, and no status column written by anything but its Actor. A stored
   status mirrors one Actor's State and only that Actor's Command or Worker
   writes it.
3. **Handlers send, they never write.** RPC, MCP and HTTP handlers and CLI
   commands change state only through an Operation (send, then `until`), and
   read only through `data`, a Query or `runtime.changes`.
4. **Workers report, Updates decide.** A Worker ends by sending one
   past-tense Message and never writes a status. Its body is wrapped so a
   defect becomes `…Failed`; no Instance stays `Running`. A Worker past ~80
   lines needs a written reason, else split into a child Actor.
5. **No check-then-act across an await.** Read-modify-write on storage only
   happens inside the owning Actor, or as one atomic update computed from
   `current`.
6. **Say how it comes back.** An Actor whose state outlives the process has a
   `Recovering` State that loads its rows and sends `Recovered`, with Stories
   for "crashed while Running" and "a message arrives while Ending".

7. **Reads are cached.** Data in a std-toolkit table is read through its
   Replica and shown at once, refreshed behind it. A request/response API
   with no table is read through Kabuki's Query cache, stale while it
   revalidates. A loading state shows only on the first load ever, as a
   Skeleton shaped like the content; never a spinner over content already
   known.

Where Kabuki doesn't fit (Cloud's per-request Worker isolates), the same
rules hold through atomic updates computed from `current`.

## What Kabuki gives

- **Send and wait from outside**: an Operation on the Actor, whose `self` has
  `send` and `until`; the caller runs `yield* instance.operations.x(args)`.
  `runtime.root` / `runtime.at(address)` reach a live Instance
  (`foundation/kabuki/src/core/runtime/reach.ts`, `runtime/live/operation.ts`).
- **Reads**: `data` entries, Query / Mutation (`docs/data.md`, `docs/query.md`),
  `runtime.changes`.
- **Capabilities**: a State's `provides` gives a Context.Service to the code
  below it, built from `self`.
- **Keyed children**: `Actor.child(Row, { each: ... })`; live children carry
  `key`.
- **Workers** report with `self.send`; stopping work is changing the Model.
- **Persistence**: `Snapshot` and `History`, unused in Connect today.

WP0 adds what's missing: `until` on a Worker's and a Provide's `self`, `send`
there returning `Sent`, a keyed-child getter, and a timeout on `until`.

## What was wrong (from the audit, worst first)

**High**

1. **CLI Chat**: `actor-chat` has only `Running/Done`; status, the queued
   message, approvals and credentials live in `chats.db` and service Maps,
   written from five places (`cli/src/server/rpc/chats/`,
   `actor-chat/logic/workers/turn.ts`, `services/chats/real/index.ts`). Stale
   status overwrites, a follow stream that closes before the reply,
   credentials wiped or lost on restart, cancel missing while waiting,
   duplicate approvals from parallel calls, a second queue in `actor-chats`.
   **Target**: one Chat Actor per Chat — `Recovering | Idle | Running |
   Waiting | Calling | Cancelling | Failed` — whose Model holds the queue,
   credential and cancel; the turn is a Worker that only reports; `chats.db`
   is its log, written only by it; handlers call Operations `prompt` (acks
   with the event index to stream from), `answer`, `cancel`.
2. **CLI forced-update list**: `services/store/real/index.ts` read-modify-write
   from three writers (one a separate process). Atomic now, then owned by the
   Plugins Actor (`ForceAsked`; the CLI command goes over the control socket).
3. **Cloud plugin `off` list**: `cloud/src/db/plugins.ts`
   `getAndUpdate` ignores `current`; four writers; TurnOff's "all off" check
   reads stale data. Compute inside `getAndUpdate(current => …)`.
4. **Hub installed page**: `hub/src/services/pages/real` has three writers and a
   check-then-set busy flag. **Target**: an `actor-page` per Plugin —
   `Missing → Installing → Installed → Checking → Newer → Updating → Failed`;
   Frames forward `CheckAsked` / `UpdateAsked`.
5. **Library server**: Item rows written by the download loop, editor,
   reader, handlers and startup reset. **Target**: an Item Actor per row
   (`Queued / Downloading / Ready / Failed`, with a trim sub-state) and
   Downloads / Trims Actors that pick work by message.
6. **AI Explainer server**: course lifecycle in `work()` / `writeEdit` /
   store reset, outside the Director. **Target**: a Course Actor per series
   (`Queued / Planning / Rendering / Ready / Failed`); retry and mark are
   messages.

**Medium** 7. CLI Agents settings read-modify-write unlocked, `process.env` writes
(`services/agents/real`) — an Agents Actor; turning an agent off stops its
Chats. 8. CLI runner module-level Map (`services/runner/real/runners.ts`) — into the
Plugin Actor's Model. 9. Hub chat→target memory (`hub/src/services/frames/real/chat.ts`) — drop,
resolve per call. 10. Hub phone downloads/link handoff (`hub/src/services/phone/real`) — the native
stream the only writer; link handoff in the account Actor. 11. Hub self-update loop (`hub/src/services/versions/real`) — an `actor-version`
with a timeout and `Failed`. 12. Kit keeper (`kit/ui/src/store/tree/kept/kept.ts`) — a Keeper Actor with a
child per key. 13. Kit `actor-chat` flags `starting/pending/closing/answering` — States
`Idle / Starting / Following / Refused`. 14. Kit host / mount (`kit/ui/src/services/host/real/` hangs if Watch fails first;
`kit/ui/src/mount.tsx` keeps the account lifecycle in React) — a root Actor. 15. Cloud `cloud/src/rpc/hub.ts` two writes with nothing tying them.

**Fine as services**: Door, Target, Releases, Downloads, Build, Cloudflared,
Heartbeat client, Locks, Runner `child.ts`, every Worker door in Cloud,
caches of fixed data, the explainer journal, ffmpeg / yt-dlp / claude
wrappers, fake worlds. Already right: the CLI Plugin Actor, Tunnel, the
Computer page, Attention.

## Work packages

- **WP0 Kabuki** (`foundation/kabuki/src/core`), first.
- **WP1 CLI Chats**: items 1; `actor-chats/**`, `services/chats/**`,
  `cli/src/server/`, chat schemas in `contracts/plugin/src/shared/` and `contracts/cloud/src/agent/`.
- **WP2 CLI Plugins and settings**: items 2, 7, 8; `actor-plugins/**`,
  `actor-plugin/**`, `services/{store,agents,runner}/**`, `commands/plugins/**`.
- **WP3a Cloud and Hub services**: items 3, 4, 9–11, 15
  (`cloud/src/**`, `hub/src/services/**`, `actor-plugin-tab`, a new
  `actor-page`).
- **WP3b Hub Settings**: every Settings read cached (rule 7), Skeletons
  instead of spinners, the Settings header's spacing, Apps with their
  Computers as a clear hierarchy, and web-platform-guidelines' "what good UI
  is" (`hub/**/actor-settings/**`, `.claude/skills/web-platform-guidelines`).
- **WP4 Kit**: items 12–14.
- **WP5 Plugins**: items 5, 6, and todos' DB-then-mirror.
