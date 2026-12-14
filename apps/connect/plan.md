# Connect Architecture Restructure & Cleanup Plan

> **Governing decision:** [ADR 0067](./docs/adr/0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md)
> **Kabuki rules:** [kabuki-guidelines](../../.claude/skills/kabuki-guidelines/SKILL.md)
> **Package & repo rules:** [AGENTS.md](../../AGENTS.md), [apps/connect/AGENTS.md](./AGENTS.md)

This file is the live tracker, package blueprint, verification guide, and
subagent orchestration plan for restructuring Connect into explicit contracts,
boxes, and runtime kits.

---

## Live Progress Tracker

| Task    | Scope                                                                                                              | Depends On          | Parallel With        | Status     | Notes                                                           |
| ------- | ------------------------------------------------------------------------------------------------------------------ | ------------------- | -------------------- | ---------- | --------------------------------------------------------------- |
| **T0**  | Write ADR 0067 & mark replaced ADRs (`0039`, `0048`, `0055`, `0060`)                                               | —                   | —                    | `done`     | Completed                                                       |
| **T1**  | Add collapsed package-level graph view in DevTools Monoverse (`devtools/devtools/src/app/monoverse`)               | T0                  | T2                   | `done`     | Narrower: Monoverse lists dev deps and uses/used-by (446940adf) |
| **T2**  | Create `contracts/{plugin, cloud, host}` from `protocol/` & `plugin/src/define/`                                   | T0                  | T1                   | `done`     | 86140c802                                                       |
| **T3**  | Create `kit/{server, ui, plugin}` (Host-only UI transport; drop direct/subdomain code)                             | T2                  | T4A, T4D             | `done`     | aacde5692                                                       |
| **T4A** | Extract pure `cloud/` (Cloudflare Worker only; remove subdomain doors & Hub code)                                  | T2                  | T3, T4B, T4D         | `done`     | Zero React/Hub/Shell deps                                       |
| **T4B** | Extract pure `hub/` (Kabuki web app; uniform HostRpc iframe hosting on web & native)                               | T2                  | T3, T4A, T4D         | `done`     | Zero Worker/D1/Shell deps                                       |
| **T4C** | Create thin `deploy/` package composing `cloud/` + `hub/` into 1 Cloudflare Worker                                 | T4A, T4B            | T4D, T5              | `done`     | Vite + Alchemy + ~40-line worker                                |
| **T4D** | Rename `app/` → `shell/` (fix reverse dep, Xcode/Gradle paths, Capacitor config)                                   | T0                  | T1, T2, T3, T4A, T4B | `done`     | Native iOS/Android shell                                        |
| **T5**  | Align & audit `cli/` (`@kestack/connect`) as a clean Kabuki server app                                             | T2, T3              | T4C                  | `done`     | 4b75691fa; lifecycle state left in services (see below)         |
| **T6A** | Clean up & migrate `plugins/todos` (Kabuki server + UI trees)                                                      | T3, T5              | T6B, T6C             | `done`     | ba9f99776                                                       |
| **T6B** | Clean up & migrate `plugins/library` (Kabuki server + UI trees; tidy loose server files)                           | T3, T5              | T6A, T6C             | `done`     | 357efc58e                                                       |
| **T6C** | Clean up & migrate `plugins/local-ai-explainer`                                                                    | T3, T5              | T6A, T6B             | `done`     | b78694e6a                                                       |
| **T7**  | Update `dev/` (Ring-3 seam + Ring-4 E2E tests), delete legacy `protocol/` & `plugin/`, update docs                 | T4C, T4D, T5, T6A–C | —                    | `done`     | 752731ced + wave 6b cleanup (dev on public doors, docs, CI)     |
| **P2**  | _(Later phase)_ `web-platform` data & lifecycle abstractions (Replica lists, Replica Singles, Device→Account tree) | T7                  | —                    | `deferred` | Case-by-case migration after P1                                 |

## What landed

The package map as built (folder → package, preset, Connect imports):

| Folder             | Package                            | Published  | Preset    | Imports from Connect                                                                                        |
| ------------------ | ---------------------------------- | ---------- | --------- | ----------------------------------------------------------------------------------------------------------- |
| `contracts/plugin` | `@kestack/connect-plugin-contract` | private    | `default` | none; doors `.`, `./package`, `./shared`, `./server`                                                        |
| `contracts/cloud`  | `@kestack/connect-cloud-contract`  | private    | `default` | `contracts/plugin`; doors `heartbeat`, `forward`, `live`, `hub`, `releases`, `agent`                        |
| `contracts/host`   | `@kestack/connect-host-contract`   | private    | `default` | `contracts/plugin`; `rpc/` (six groups), `handshake/`, `local/`                                             |
| `cloud`            | `@kestack/connect-cloud`           | private    | `default` | the cloud and plugin contracts; exports `./server`, `./testing`                                             |
| `hub`              | `@kestack/connect-hub`             | private    | `kabuki`  | the three contracts; exports `./client`, `./shell`, `./testing`                                             |
| `deploy`           | `@kestack/connect-deploy`          | private    | `default` | `cloud`, `hub` and their contracts                                                                          |
| `shell`            | `@kestack/connect-shell`           | private    | `default` | `hub` (its `./shell` config)                                                                                |
| `cli`              | `@kestack/connect`                 | **public** | `kabuki`  | the cloud and plugin contracts, bundled; exports `.`, `./testing`                                           |
| `kit/server`       | `@kestack/connect-plugin-server`   | private    | `default` | `contracts/plugin`                                                                                          |
| `kit/ui`           | `@kestack/connect-plugin-ui`       | private    | `kabuki`  | `contracts/plugin`, `contracts/host`; exports `.`, `./testing`                                              |
| `kit/plugin`       | `@kestack/connect-plugin`          | **public** | `default` | bundles `contracts/plugin`, `kit/server`, `kit/ui` (`vp pack`, types from `../../tsconfig.kit-plugin.json`) |
| `plugins/*`        | `@kestack/connect-plugin-*`        | private    | `kabuki`  | `@kestack/connect-plugin`, `@kestack/connect` (dev, for `ke-connect`)                                       |
| `dev`              | `connect-dev`                      | private    | `default` | every package through its exports; the todos Plugin from its folder                                         |

How it differs from the blueprint above:

- `HostRpc` is six groups: `ComputersRpc`, `CallsRpc` (with `Restart`),
  `FilesRpc`, `PhoneRpc`, `ChatRpc`, `LifecycleRpc`; Tidy is part of
  Lifecycle, not its own group. On the web the Hub frames a sandboxed
  `blob:` document it builds from `/p/<plugin>/bundle.json`; a Plugin
  page's code is one self-starting module and can fetch nothing.
- Cloud serves one origin: every Plugin route is `/p/<plugin>/…`
  (`c/<computer>/…`, `bundle.json`, `link`, `file/<token>`). The Hub bundle
  stays at `/connect/hub-bundle.json`.
- `shell` depends on `hub` (its `./shell` config), not on nothing.
- `kit/server` is flat files (`server.ts`, `test.ts`, `checks.ts`,
  `services.ts`, `node/`), not `runtime/` and `checks/` folders; `kit/ui`
  keeps `actor-page/` beside `actor-accounts/`, not under it, and still
  exports `Transport`, `Transports` and `Session` from the door era.
- The CLI's actor tree also has `actor-plugin` and `actor-chat`; `src/` keeps
  `dev-real.ts`, `devtools/` and `folders/` outside the blueprint, behind
  three monoverse exceptions.
- Plugins: todos' root Actor is `actor-todos`, library's `actor-items`,
  AI Explainer's `actor-director`; each keeps its tests beside the code.
- `dev`: `tests/seams/{cli-cloud,hub-cloud,hub-kit}` and
  `tests/e2e/{todos,access,agents,data,local}`, over `tests/world.ts` and
  `tests/frame.ts`; the CLI comes only through `@kestack/connect/testing`.
- CI builds what the deploy needs with
  `pnpm --filter '@kestack/connect-deploy^...' --filter '{./apps/connect/plugins/*}^...' run build`
  (topological), and deploys Connect when `deploy`, `dev` or a Plugin is
  reached. The Hub's fake dev has its own Portless name,
  `connect-hub.kishore`.
- ADRs 0043, 0047, 0049, 0050, 0052, 0054 and 0058 are marked partly
  replaced by 0067, beside 0039, 0048, 0055 and 0060.

## Left for later

- CLI services still hold lifecycle state: `agents/real`, `control/real`,
  `sign-in/real`, `target/real`, `heartbeat/real/client.ts`.
- CLI `dev-real.ts`, `devtools/` and `folders/` sit outside the layout.
- The CLI's agents RPC handlers call services directly, not an Actor's
  Operations.
- The Hub's agents service is not behind `services/cloud`.
- `kit/ui`: phase flags in Models, and real code importing fakes for the
  harness fallback; the door-era names `Transport`, `Transports`, `Session`.
- `kit/ui`'s `build` (its declaration emit) fails with TS7056 at
  `src/actor-page/actor.tsx` (`makePage` needs an explicit type), which
  stops CI's `pnpm build` before `kit/plugin`; `kit/plugin` packs from source
  when `kit/ui/dist` is absent.
- `kit/server` and `kit/ui` have no README.
- `@kestack/connect-plugin` exports a `@kestack/source` condition to `src/`,
  which its tarball does not ship: give it `publishConfig.exports` as the
  CLI has.
- The published CLI imports `@kestack/devtools-kabuki/app` on demand, a dev
  dependency only.
- library: the Shelf contract is too wide, `rename_folder` is not atomic,
  and its root Actor is named `actor-items`.
- Plugins' Cards live in `view/`.
- `dev` reads the todos Plugin from its folder (`../../plugins/todos/src`):
  a Plugin has no exports.
- DevTools has no app-wide fake mode.
- Native Hub pages (Local pages) are not covered by a seam test.
- `dev:real` was not exercised in this restructure: it needs the Auth
  Worker.
- The next deploy removes the wildcard DNS record and the Plugin-subdomain
  routes from each stage.
- `.claude/specs/code-plugin.md` still names paths of a design that was
  never built (`cloud/src/app/…`, `plugins/code`, `plugins/bot`).
- Phase 2 (web-platform data abstractions, below) is untouched.

---

## Orchestration

One orchestrator runs the waves below; every subagent runs on Opus 5.5.

| Wave | Agents (parallel) | Tasks                                                                                     |
| ---- | ----------------- | ----------------------------------------------------------------------------------------- |
| 0    | orchestrator      | Baseline: record what lint and tests are green today                                      |
| 1    | 3                 | T2 contracts · T4D `app/` → `shell/` · T1 DevTools package graph                          |
| 2    | 1                 | T4S mechanical split of `cloud/` into `cloud/` + `hub/` + `deploy/` (no behaviour change) |
| 3    | 3                 | T3 kit · T4A `cloud/` cleanup · T4B `hub/` on the Host-only frame channel                 |
| 4    | 2                 | T5 `cli/` · T4C finish `deploy/`                                                          |
| 5    | 3                 | T6A `todos` · T6B `library` · T6C `local-ai-explainer`                                    |
| 6    | 1                 | T7 `dev/` seam and E2E tests, delete shims, docs, full verification                       |

Rules for every subagent:

1. **One owner per folder.** An agent edits only the folders its brief names.
   The orchestrator alone edits shared files (`pnpm-workspace.yaml`, the
   lockfile, root configs) and does so between waves.
2. **Move first, then reshape.** Move the code with its tests green, then make
   it a Kabuki app (the Worker stays plain RPC). Deeper per-package cleanup is
   a later story.
3. **Shims keep the repo green.** `protocol/` and `plugin/` stay as thin
   re-exports of the new packages until T7 deletes them.
4. **`HostRpc` is small RPC groups, one responsibility each** (for example
   computers, calls, files, phone, chat, lifecycle), not one wide group.
5. **Subagents never commit.** The orchestrator verifies lint and tests,
   reads the diff, updates the tracker, and commits one commit per task on
   `feat/connect-rebuild`.

---

## Target Architecture Reference

### Package Map, Publishing & Monoverse Presets

| Folder                          | Package Name                       | Published? | `monoverse.json` Preset | Allowed Connect Dependencies               |
| ------------------------------- | ---------------------------------- | ---------- | ----------------------- | ------------------------------------------ |
| `apps/connect/contracts/plugin` | `@kestack/connect-plugin-contract` | private    | `default`               | _(none)_                                   |
| `apps/connect/contracts/cloud`  | `@kestack/connect-cloud-contract`  | private    | `default`               | `contracts/plugin`                         |
| `apps/connect/contracts/host`   | `@kestack/connect-host-contract`   | private    | `default`               | `contracts/plugin`                         |
| `apps/connect/cloud`            | `@kestack/connect-cloud`           | private    | `default`               | `contracts/cloud`, `contracts/plugin`      |
| `apps/connect/hub`              | `@kestack/connect-hub`             | private    | `kabuki`                | `contracts/cloud`, `contracts/host`        |
| `apps/connect/cli`              | `@kestack/connect`                 | **public** | `kabuki`                | `contracts/cloud`, `contracts/plugin`      |
| `apps/connect/kit/server`       | `@kestack/connect-plugin-server`   | private    | `default`               | `contracts/plugin`                         |
| `apps/connect/kit/ui`           | `@kestack/connect-plugin-ui`       | private    | `kabuki`                | `contracts/plugin`, `contracts/host`       |
| `apps/connect/kit/plugin`       | `@kestack/connect-plugin`          | **public** | `default`               | `contracts/plugin`, `kit/server`, `kit/ui` |
| `apps/connect/deploy`           | `@kestack/connect-deploy`          | private    | `default`               | `cloud`, `hub`                             |
| `apps/connect/shell`            | `@kestack/connect-shell`           | private    | `default`               | _(none — wraps Hub bundle)_                |
| `apps/connect/plugins/*`        | `@kestack/connect-plugin-*`        | private    | `kabuki`                | `kit/plugin` (`@kestack/connect-plugin`)   |
| `apps/connect/dev`              | `connect-dev`                      | private    | `default`               | `apps/connect/**`                          |

### Dependency Tree

```text
                        ┌──────────────────┐
                        │ contracts/plugin │  (zero Connect deps)
                        └─────▲──────▲─────┘
                              │      │
              ┌───────────────┘      └───────────────┐
              │                                      │
    ┌─────────┴────────┐                   ┌─────────┴────────┐
    │  contracts/cloud │                   │  contracts/host  │
    │ (CLI↔Cloud↔Hub)  │                   │ (Hub↔Plugin UI)  │
    └────▲────▲────▲───┘                   └────▲────────▲────┘
         │    │    │                            │        │
    ┌────┘    │    └───────┐                    │        │
    │         │            │                    │        │
┌───┴───┐ ┌───┴───┐   ┌────┴────┐               │        │
│  cli  │ │ cloud │   │   hub   ├───────────────┘        │
│ (PUB) │ │(Work.)│   │  (Web)  │                        │
└───────┘ └───▲───┘   └──▲───▲──┘                        │
              │          │   │                           │
              └────┬─────┘   │        ┌──────────────┐   │
                   │         │        │  kit/server  │   │
             ┌─────┴────┐    │        │ (Node/SQLite)│   │
             │  deploy  │    │        └──────▲───────┘   │
             │(1 Worker)│    │               │           │
             └──────────┘    │        ┌──────┴───────┐   │
                             │        │    kit/ui    ├───┘
                       ┌─────┴───┐    │ (React/OPFS) │
                       │  shell  │    └──────▲───────┘
                       │(Native) │           │
                       └─────────┘    ┌──────┴───────┐
                                      │  kit/plugin  │  (PUB: @kestack/connect-plugin)
                                      └──────▲───────┘
                                             │
                                      ┌──────┴───────┐
                                      │  plugins/*   │  (todos, library, ...)
                                      └──────────────┘
```

### Internal `src/` Blueprint for Every Package

Every long-lived app (frontend **and** server) follows the **`kabuki` preset**
(`kabuki-guidelines`). Contracts, stateless Workers, kits without Actors, and
thin deployment/shell wrappers follow the **`default` preset**.

#### 1. `apps/connect/contracts/{plugin, cloud, host}` (`preset: "default"`)

```text
contracts/plugin/src/
├── define/       # Plugin.define, Action.query, Action.mutation, Action.stream
├── package/      # plugin.json manifest, tables.json diff, contentHash, loadPackage, verify
├── shared/       # PluginName, PluginHash, SemVer, Risk, KeyName, Permissions, PluginStatus, ModelChoice, Chat schemas
└── tests/        # Schema round-trips, RPC/MCP derivation, manifest & table compatibility tests

contracts/cloud/src/
├── heartbeat/    # HeartbeatApi, paths, online helpers
├── forward/      # Caller, mayCall, HMAC signing, Credentials, Hub-origin forward routes
├── live/         # Live line protocol
├── hub/          # HubApi, MCP_PATH
├── releases/     # Release list & release log schemas
├── agent/        # Agent & Chat RPC/forward schemas
└── tests/        # Wire round-trips, full mayCall truth table, HMAC sign/verify

contracts/host/src/
├── rpc/          # HostRpc (Computers/State stream, Call/Stream/File, Phone, Chat, Lifecycle, Tidy)
├── handshake/    # FrameConnect MessagePort handshake
├── local/        # LocalPage origin helpers (native Shells)
└── tests/        # Real in-memory MessageChannel round-trips (calls, stream cancel, HostRefused, Tidy)
```

#### 2. `apps/connect/hub` (`preset: "kabuki"` — Frontend Kabuki App)

```text
hub/src/
├── app.tsx                    # Start.app(...) wiring
├── routes.ts, mount.tsx       # Router.define and Router.mount
├── real.ts                    # Real services Layer
├── fake.ts                    # FakeWorld + root Stories (pnpm dev)
├── styles.css
├── client/                    # CloudClient service (typed HubApi client)
├── actor-device/              # Root Actor (Checking | SigningIn | SignedIn)
│   ├── index.ts, actor.tsx
│   ├── logic/{shared/{shape.ts, selectors.ts}, updates.ts, commands.ts, workers.ts}
│   ├── view/{index.ts, view.tsx, shared/}
│   ├── children/
│   │   ├── actor-hub-update/
│   │   └── actor-account/     # Signed-in Account → Computers, Plugin iframe slots, Settings
│   ├── stories/index.ts
│   └── tests/
└── services/                  # One folder per IO edge: contract/ + real/ + fake/
    ├── cloud/                 # Speaks contracts/cloud (HubApi, Live, Forward relay)
    ├── frames/                # Implements Host side of contracts/host (MessagePort)
    ├── pages/                 # Web sandboxed iframe loader vs Native local-pages installer
    ├── phone/                 # Capacitor Shell Plugins (web no-op vs native real)
    └── accounts/, sign-ins/, network/, storage/, databases/, versions/, agents/, place/
```

#### 3. `apps/connect/cli` (`preset: "kabuki"` — Server Kabuki App behind thin RPC)

```text
cli/src/
├── main.ts                    # CLI binary entrypoint (real Layer)
├── dev.ts                     # Fake mode + DevTools
├── fake.ts                    # FakeWorld + root Stories
├── testing.ts                 # Clean test/runtime door for Ring-3 seam tests (replaces deep relative imports)
├── commands/                  # Thin CLI commands (serve, stop, list, add, remove, build, check, release)
├── server/                    # Thin HTTP/RPC wire adapter — calls actor-cli ONLY via Operations
│   ├── index.ts
│   └── rpc/{computer, agents, chats, control}/
├── actor-cli/                 # Root Server Actor (owns all computer lifecycle state)
│   ├── index.ts, actor.ts
│   ├── logic/{shared/, updates.ts, commands.ts, workers.ts, operations.ts}
│   ├── children/
│   │   ├── actor-tunnel/      # Cloudflare tunnel lifecycle
│   │   ├── actor-plugins/     # Plugin install / start / stop / update lifecycle
│   │   ├── actor-chats/       # Agent Chat & Approval lifecycle
│   │   └── actor-agents/      # Detected Agents & Models list
│   ├── stories/index.ts
│   └── tests/
└── services/                  # contract/ + real/ + fake/ (heartbeat, cloudflared, runner, chats, agents, door, secrets, store, ...)
```

#### 4. `apps/connect/cloud` (`preset: "default"` — Stateless Cloudflare Worker)

_(Per `kabuki-guidelines`: stateless per-request Worker isolates don't keep a
long-lived Actor runtime; state integrity is enforced via atomic updates
computed from `current` in `db/`.)_

```text
cloud/src/
├── index.ts                   # Exports serveOver, serve, cloudTable
├── db/                        # Single std-toolkit D1 table + frozen snapshots + entities
├── rpc/                       # Thin HeartbeatApi & HubApi handlers
├── http/                      # Forward, Live line, Agents, Hub & Plugin Bundles, Releases
├── mcp/                       # /mcp endpoint
├── services/                  # store, forwarder, signer
└── tests/                     # Pure in-memory Worker tests (Node SQLite + fake fetch)
```

#### 5. `apps/connect/kit/{server, ui, plugin}`

```text
kit/server/src/                # preset: "default" — Node/SQLite runtime (zero React, Cloud or Host)
├── index.ts                   # Plugin.server, table, files, status, caller, key, models, test
├── runtime/                   # Mounts a Plugin's RPC/MCP handlers + kit services
├── node/                      # Local Node HTTP server spawned by CLI
├── checks/                    # Setup checks runner
└── tests/

kit/ui/src/                    # preset: "kabuki" — Browser/React iframe guest (speaks ONLY contracts/host)
├── index.ts                   # Plugin.ui, replica, mutation, client, layer, Card.for
├── actor-accounts/            # Root Kit Actor (scoped per account reported by Host)
│   └── children/actor-page/   # Page chrome, Status line, Drawer, About, Chat Launcher
├── store/                     # MemoryStore (web ephemeral) vs OPFS SqliteStore (native persistent)
├── services/
│   └── host/                  # contract/ + real/ (MessagePort HostRpc ONLY) + fake/
└── tests/                     # MessageChannel HostRpc compliance tests + Actor Stories

kit/plugin/src/                # preset: "default" — PUBLISHED as @kestack/connect-plugin
├── index.ts                   # Re-exports contracts/plugin (.)
├── server.ts                  # Re-exports kit/server (./server)
└── ui.ts                      # Re-exports kit/ui (./ui)
```

#### 6. `apps/connect/plugins/<name>` (`preset: "kabuki"` — Two clean Kabuki trees)

```text
plugins/<name>/src/
├── plugin.ts                  # Plugin.define (monoverse door)
├── actions.ts                 # Action.query / Action.mutation / Action.stream (monoverse door)
├── tables.ts                  # Frozen std-toolkit tables + db/tests/ snapshots (monoverse door)
├── assets/                    # icon.svg, etc.
├── migrations/                # Dated idempotent migrations (only when needed)
├── server/                    # Kabuki Server App behind thin Plugin.server RPC/MCP handlers
│   ├── index.ts               # Thin Plugin.server(def, { checks, layer, handlers }) → calls actor-<name> Operations
│   ├── actor-<name>/          # Owns all server state & workflows (logic/, children/, stories/, tests/)
│   └── services/              # External edges: contract/ + real/ + fake/ (e.g. yt-dlp, ffmpeg, claude, shelf)
└── ui/                        # Kabuki Frontend App running in Hub iframe
    ├── index.tsx              # Plugin.ui(def, <Name>View, { shows, replicas, cards })
    ├── actor-<name>/          # Owns UI state, Replica reads, optimistic mutations (logic/, view/, children/, stories/, tests/)
    └── services/              # UI-only services if any (contract/ + real/ + fake/)
```

#### 7. `apps/connect/deploy` & `apps/connect/shell` (`preset: "default"`)

- `deploy/`: ~40-line `worker.ts`, `vite.config.ts`, `alchemy.run.ts`, `portless.json`, `infra/` composing `cloud` + `hub` into the one Cloudflare Worker.
- `shell/`: `shell.config.ts`, `web/index.html` bootstrap, `ios/`, `android/`.

---

## Surgical Verification Strategy (4 Rings)

Every task includes verification at the right ring so bugs are localized to the
exact owning Actor or contract seam:

1. **Ring 1 — Contract Suites (inside `contracts/{plugin, cloud, host}`):**
   Pure schema round-trips, `mayCall` truth table, HMAC sign/verify, manifest &
   table compatibility checks, and real in-memory `MessageChannel` round-trips
   for `HostRpc`. Zero network, zero boxes.
2. **Ring 2 — Box Isolation & Actor Verification (inside each box):**
   - `hub`: `pnpm dev` Fake World + Actor Stories + **Host compliance test**
     (Hub's real `HostRpc` server on one end of a `MessageChannel`, driven by a
     `contracts/host` test client).
   - `kit/ui`: Actor Stories + **Guest compliance test** (`kit/ui`'s real `Host`
     client on one end of a `MessageChannel`, backed by a stub `HostRpc` server,
     testing both ephemeral `MemoryStore` and persistent OPFS `SqliteStore`).
   - `cli`: Fake mode + Actor Stories (`actor-cli`, `actor-tunnel`,
     `actor-plugins`, `actor-chats`, `actor-agents`) + thin `server/rpc/`
     Operation tests.
   - `cloud`: In-memory Worker tests over Node SQLite (`makeNodeSQLite`) + fake
     `fetch` + `fakeGuard`.
   - `plugins/*`: `Plugin.test(def, server, { layer: fakeServices })` for the
     server Kabuki runtime, `db/tests/` frozen snapshot checks, `Plugin.layer`
     for UI Stories, and `ke-connect check`.
3. **Ring 3 — Pairwise Contract-Seam Tests (in `apps/connect/dev`):**
   Real left ↔ real right across one contract over in-memory transport (no
   mocks hiding wire drift):
   - **CLI ↔ Cloud** (`contracts/cloud` over in-memory `fetch`, importing `cli`
     only via its clean `testing.ts` door — never reaching into `cli/src/`).
   - **Hub ↔ Cloud** (`contracts/cloud` over in-memory `fetch`).
   - **Hub ↔ Plugin UI** (`contracts/host` over a real `MessageChannel` wiring
     Hub's real `HostRpc` server to `kit/ui` running `todos` UI).
4. **Ring 4 — Full Vertical E2E (in `apps/connect/dev`):**
   A small high-value suite wiring `todos` server + `cli` + `cloud` + `hub` +
   `todos` UI end to end.

---

## Subagent Task Briefs

### Task 1 — Collapsed Package-Level Graph View in DevTools Monoverse

**Owner:** Subagent 1 (DevTools / Monoverse)
**Files touched:** `devtools/monoverse/**` (data helper if needed), `devtools/devtools/src/app/monoverse/**`
**Depends on:** T0

#### Requirements

1. Keep `monoverse.workspace.json` unchanged for now (no workspace enforcement
   rules yet — boundaries are checked visually first).
2. Add a **collapsed package-level visualization** in DevTools' Monoverse tool
   (`devtools/devtools/src/app/monoverse`) that shows:
   - The workspace packages collapsed to one node per package (grouped by
     folder hierarchy, e.g. `foundation/`, `platform/`, `devtools/`,
     `apps/connect/contracts/*`, `apps/connect/kit/*`, `apps/connect/*`).
   - Directed edges showing real `package.json` workspace dependencies between
     packages so the Connect architecture can be visually audited at a glance.
   - Ability to focus/filter to a subtree (such as `apps/connect`) or inspect a
     package's incoming/outgoing package edges.
3. Follow `kabuki-guidelines` for any Actor changes in `devtools/devtools`.
4. **Verification:** `pnpm -F @kestack/devtools lint && test` (and
   `@kestack/monoverse` if touched).

---

### Task 2 — Create `contracts/{plugin, cloud, host}`

**Owner:** Subagent 2 (Contracts)
**Depends on:** T0

#### Requirements

1. Add `apps/connect/contracts/*` and `apps/connect/kit/*` to
   [pnpm-workspace.yaml](../../pnpm-workspace.yaml).
2. Create **`apps/connect/contracts/plugin`** (`@kestack/connect-plugin-contract`,
   private, `default` preset):
   - Move `Plugin.define`, `Action.query/mutation/stream` from
     `apps/connect/plugin/src/{define,shared}/`.
   - Move `package/` (`plugin.json`, `tables.json`, `contentHash`, `loadPackage`,
     `verify`) and shared plugin/agent/chat value schemas from
     `apps/connect/protocol/src/{package,shared}/`.
   - Zero Connect deps, zero React.
3. Create **`apps/connect/contracts/cloud`** (`@kestack/connect-cloud-contract`,
   private, `default` preset):
   - Move `heartbeat/`, `forward/` (`mayCall`, `Caller`, signing, credentials),
     `live/`, `hub/` (`HubApi`, `MCP_PATH`), `releases/`, `agent/`.
   - Remove subdomain Plugin-door helpers (`pageHost`, `pageOfHost`,
     `pageOrigin`, `DoorSession`, `DoorRelease`, `UiUpdate`, wildcard origin
     checks). Replace with Hub-origin Cloud forward & bundle paths
     (`/p/<plugin>/c/<computer>/...`, `/p/<plugin>/bundle.json`).
   - Depends ONLY on `contracts/plugin` + `foundation/*`.
4. Create **`apps/connect/contracts/host`** (`@kestack/connect-host-contract`,
   private, `default` preset):
   - Move `frame/` (`HostRpc`, `FrameConnect`, `Phone`, `LocalPage`, `Tidy`,
     `Insets`, `Touch`).
   - Complete `HostRpc` as the **only** channel for a Plugin UI:
     - `State`/`Computers` stream (active account, Computers running this
       Plugin, live Status & Version, storage mode `'ephemeral' | 'persistent'`)
     - `Call` / `Stream` / `File` (or scoped `Fetch` over `/c/<computer>/...`)
       forwarded by Hub to Cloud
     - `Phone`, `Chat`, and `Lifecycle` (drawn, immersive, theme, insets, tidy)
   - Depends ONLY on `contracts/plugin` + `foundation/*`. Never imports
     `contracts/cloud`.
5. **Verification (Ring 1):** `pnpm -F @kestack/connect-plugin-contract lint && test`,
   `pnpm -F @kestack/connect-cloud-contract lint && test`,
   `pnpm -F @kestack/connect-host-contract lint && test` (including real
   in-memory `MessageChannel` `HostRpc` tests).

---

### Task 3 — Split Plugin Kit into `kit/{server, ui, plugin}`

**Owner:** Subagent 3 (Plugin Kit)
**Depends on:** T2

#### Requirements

1. Create **`apps/connect/kit/server`** (`@kestack/connect-plugin-server`,
   private, `default` preset):
   - Move `apps/connect/plugin/src/server/` (`Plugin.server`, `Plugin.table`,
     `Plugin.files`, `Plugin.status`, `Plugin.caller`, `Plugin.key`,
     `Plugin.models`, `Plugin.test`, checks, node HTTP server).
   - Depends ONLY on `contracts/plugin` + `foundation/*` + `@effect/platform-node`.
2. Create **`apps/connect/kit/ui`** (`@kestack/connect-plugin-ui`,
   private, `kabuki` preset):
   - Move `apps/connect/plugin/src/ui/` (`Plugin.ui`, `Plugin.replica`,
     `Plugin.mutation`, `Plugin.client`, `Plugin.layer`, `Card.for`,
     `actor-accounts/`, `actor-page/`, `store/`).
   - Delete all direct-door / subdomain / standalone / `/#keep` code
     (`standalone.ts`, `app-url.ts`, direct cookie fetches, `contracts/cloud`
     imports).
   - Route every computer RPC, live stream, and file read through `Host`
     (`contracts/host` `HostRpc` over `MessagePort`).
   - Back Replicas with `MemoryStore` when Host reports `'ephemeral'` (Web) and
     OPFS `SqliteStore` when Host reports `'persistent'` (Native Shell).
   - Audit `actor-accounts/` & `actor-page/` against `kabuki-guidelines` and
     set `monoverse.json` to `"preset": "kabuki"`.
   - Depends ONLY on `contracts/plugin`, `contracts/host`, `platform/web-platform`,
     `foundation/*`.
3. Create **`apps/connect/kit/plugin`** (`@kestack/connect-plugin`,
   **published**, `default` preset):
   - Exports `.` (`contracts/plugin`), `./server` (`kit/server`), `./ui`
     (`kit/ui`).
   - Build bundles private workspace packages via `vp pack` so the published
     tarball has zero unresolved private workspace deps.
4. **Verification (Ring 2):** lint + test all 3 packages (including `kit/ui`
   `MessageChannel` Guest compliance tests in both ephemeral and persistent
   modes + Actor Stories), `pnpm -F @kestack/connect-plugin build`.

---

### Task 4 — Split `cloud/` → `cloud/` + `hub/` + `deploy/`, and Rename `app/` → `shell/`

#### Task 4A — Pure `apps/connect/cloud` (Cloudflare Worker)

**Owner:** Subagent 4A (Cloud Worker)
**Depends on:** T2

1. Remove `src/hub/`, `src/start.tsx`, `src/real.ts`, `src/fake.ts`,
   `src/styles.css`, `public/`, `vite.config.ts`, `alchemy.run.ts`, `infra/`,
   and all React / Kabuki UI / Capacitor / `@kestack/connect-app` deps.
2. Organize `src/` per the Cloud Worker blueprint (`db/`, `rpc/`, `http/`,
   `mcp/`, `services/`, `tests/`) under `monoverse.json` preset `default`.
3. Remove all `<plugin>-plugin.<zone>` subdomain routing, per-plugin HTML
   shells, `/connect/manifest.webmanifest`, `/connect/icon*`, and
   `/connect/tidy`. Serve plugin forward & bundle routes on the Hub's single
   Cloud origin.
4. **Verification (Ring 2):** `pnpm -F @kestack/connect-cloud lint && test`
   (in-memory Node SQLite + fake `fetch` Worker suite).

#### Task 4B — Pure `apps/connect/hub` (Kabuki Web App)

**Owner:** Subagent 4B (Hub Frontend)
**Depends on:** T2

1. Create `apps/connect/hub` (`@kestack/connect-hub`, private, `kabuki` preset)
   per the Hub blueprint (`src/app.tsx`, `real.ts`, `fake.ts`, `client/`,
   `actor-device/`, `services/`).
2. Remove `@kestack/connect-app` dependency (no reverse dependency on `shell/`).
3. Update `services/frames/` and `services/pages/`:
   - **Web:** mount each Plugin in a sandboxed iframe (`sandbox="allow-scripts"`)
     and connect `MessagePort` speaking `contracts/host` (`HostRpc`). Remove
     `/#keep` preloader and `/connect/tidy` subdomain frames.
   - **Native Shell:** keep `local-pages` bundle install & Local page framing
     ([ADR 0061](./docs/adr/0061-the-phone-app-installs-the-hub-and-every-plugin-page.md))
     over the exact same `HostRpc` service.
   - Relay Plugin computer RPCs/streams/files to `cloud` on the single Cloud
     origin.
4. Audit all Hub Actors & Services against `kabuki-guidelines`.
5. **Verification (Ring 2):** `pnpm -F @kestack/connect-hub lint && test`
   (including Actor Stories and Hub's `MessageChannel` `HostRpc` compliance
   tests).

#### Task 4C — Thin `apps/connect/deploy` (Cloudflare Worker Composer)

**Owner:** Subagent 4C (Deploy)
**Depends on:** T4A, T4B

1. Create `apps/connect/deploy` (`@kestack/connect-deploy`, private, `default`
   preset) holding `worker.ts`, `vite.config.ts`, `alchemy.run.ts`,
   `portless.json`, and `infra/`.
2. Compose `@kestack/connect-cloud` (`serve`) + `@kestack/connect-hub` (Kabuki
   Start entry) into the single Cloudflare Worker.
3. **Verification:** `pnpm -F @kestack/connect-deploy lint && test` and confirm
   Vite/Cloudflare build succeeds cleanly.

#### Task 4D — Rename `apps/connect/app` → `apps/connect/shell`

**Owner:** Subagent 4D (Native Shell)
**Depends on:** T0

1. Move `apps/connect/app` → `apps/connect/shell` (`@kestack/connect-shell`,
   private, `default` preset).
2. Follow root [AGENTS.md](../../AGENTS.md) "Moving a package" checklist:
   update `tsconfig.json`, `monoverse.json`, `README.md`, and relative paths in
   `ios/App/App.xcodeproj/project.pbxproj` and `android/`.
3. **Verification:** `pnpm -F @kestack/connect-shell lint` and verify native
   project relative plugin paths resolve cleanly.

---

### Task 5 — Align & Audit `apps/connect/cli` (`@kestack/connect`)

**Owner:** Subagent 5 (CLI)
**Depends on:** T2, T3

#### Requirements

1. Point `cli` at `@kestack/connect-cloud-contract` and
   `@kestack/connect-plugin-contract` (never `cloud`, `hub`, `shell`, or
   `kit/ui`), ensuring `pnpm -F @kestack/connect build` bundles private
   contract code cleanly for npm publishing.
2. Add a clean `src/testing.ts` runtime door (or `./testing` export) so
   `apps/connect/dev` runs Ring-3 seam tests without reaching into
   `cli/src/services/...`.
3. Audit `cli` against `kabuki-guidelines` (`preset: "kabuki"`):
   - `actor-cli/` (`actor-tunnel`, `actor-plugins`, `actor-chats`,
     `actor-agents`) owns all lifecycle state.
   - `server/rpc/` is a thin wire adapter calling Actors strictly via
     Operations (`send` + bounded `until`).
   - Zero mutable lifecycle `Ref`/`Map`/`let` in `services/*/real/` outside
     `*Cache`.
4. Update `ke-connect build` / `check` / `release` to emit clean iframe Plugin
   bundles compatible with both web sandboxed frames and native `local-pages`.
5. **Verification (Ring 2):** `pnpm -F @kestack/connect lint && test && build`.

---

### Task 6 — Clean Up & Migrate Plugins (Parallel Subagents)

**Depends on:** T3, T5
**Run in parallel:** T6A (`todos`), T6B (`library`), T6C (`local-ai-explainer`)

For **each** plugin:

1. Depend ONLY on `@kestack/connect-plugin` from Connect (plus `foundation/*`,
   `platform/web-platform`, `@kestack/devtools-kabuki`).
2. Enforce `monoverse.json` preset `kabuki` with doors limited to
   `src/plugin.ts`, `src/actions.ts`, `src/tables.ts`.
3. Structure **`src/server/`** as a clean Kabuki server app:
   - Root `src/server/actor-<name>/` owning all server state & workflows.
   - Thin `Plugin.server` handlers delegating to Actor Operations.
   - External edges moved into `src/server/services/<name>/{contract, real, fake}/`
     (in `plugins/library`, tidy loose `yt-dlp.ts`, `ffmpeg.ts`, `claude.ts`,
     `sherpa.ts`, `pages.ts`, `process.ts`).
   - Preserve all frozen `tables.ts` snapshots and `migrations/` untouched
     ([apps/connect/AGENTS.md](./AGENTS.md) Section 1).
4. Structure **`src/ui/`** (`src/ui/actor-<name>/`) to consume only the
   Host-contract `Plugin.ui` kit, with `kabuki-guidelines` audit passing.
5. **Verification (Ring 2):** `pnpm -F <plugin> lint && test` and
   `node apps/connect/cli/bin/ke-connect.mjs check apps/connect/plugins/<plugin>`.

---

### Task 7 — Update `dev/` (Ring-3 & Ring-4 Tests), Delete Legacy Packages & Update Docs

**Owner:** Subagent 7 (Integration & Cleanup)
**Depends on:** T4C, T4D, T5, T6A, T6B, T6C

1. Refactor `apps/connect/dev` into clean Ring-3 pairwise seam tests (CLI ↔
   Cloud, Hub ↔ Cloud, Hub ↔ Plugin UI over `MessageChannel`) plus Ring-4
   vertical E2E smoke tests, removing all deep relative `../../cli/src/...`
   imports.
2. Delete legacy `apps/connect/protocol` and `apps/connect/plugin`.
3. Update [apps/connect/CONTEXT.md](./CONTEXT.md),
   [apps/connect/AGENTS.md](./AGENTS.md), and [apps/AGENTS.md](../AGENTS.md) to
   match ADR 0067 (retire Plugin door / subdomain words, document the package
   map and Host-only iframe channel).
4. Run full verification:
   - `pnpm install`
   - `pnpm lint:monoverse`
   - `pnpm lint:syncpack`
   - `pnpm -r lint` and `pnpm -r test` across all touched packages
   - `ke-connect check` on every official plugin (`todos`, `library`)
   - Visual check of the Connect package graph in DevTools Monoverse (from T1).

---

## Phase 2 (Deferred — After Package Architecture Lands)

Once Tasks 1–7 are merged and green, design and roll out the opinionated
**`@kestack/web-platform`** app-data abstractions and migrate `hub` and each
Plugin onto them case by case:

1. **Device → Account Scoped Store Tree:** reusable Kabuki tree for
   multi-account switching, `Open First`, ephemeral vs OPFS persistent Store,
   and automatic pruning.
2. **Synced Entity List & Mutation Blocks** (over `@kestack/std-toolkit/replica`):
   one standard abstraction for `oldToNew` / `newToOld` / `wholeList` synced
   views + optimistic mutations + `Pending`/`Success`/`Failure` UI states.
3. **Cached One-Off Request Pattern** (over Replica's Singles, now that
   `@kestack/kabuki/query` is gone): clear recipe for non-table
   request/response calls, so agents know unambiguously when to use a
   Replica Single vs a table.
