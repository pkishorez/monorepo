# Plugins run only in Hub frames through the Host contract, and Connect splits into clean packages

> Replaces [ADR 0039](./0039-a-plugin-ui-is-on-its-own-subdomain.md) and
> [ADR 0055](./0055-an-app-keeps-its-own-code-and-the-hub-has-it-kept-before-it-is-opened.md).
> Partly replaces [ADR 0048](./0048-pages-reload-into-a-new-version-and-each-app-installs-on-its-own.md)
> (the Hub still reloads into a new build on its own; per-Plugin standalone PWA
> install and door manifests are removed) and
> [ADR 0060](./0060-a-page-on-the-phone-reaches-its-computer-through-the-hub.md)
> (Host RPC is now the only channel for a Plugin UI on web and native alike;
> direct door calls and Plugin subdomains are removed).
> Keeps [ADR 0041](./0041-three-boxes-three-lines-always-through-the-worker.md)
> (all traffic between Browser and Computer stays through the Cloud Worker) and
> [ADR 0061](./0061-the-phone-app-installs-the-hub-and-every-plugin-page.md)
> (native Shells install the Hub and Plugin bundles as Local pages).

Running every Plugin UI on its own `<plugin>-plugin.<zone>` subdomain as a
standalone installable PWA pulled a large stack of complexity across Cloud, the
Hub and the Plugin kit: wildcard sign-in cookies, per-door CORS and Origin
checks, dual transports in the kit (direct on web vs relay on native),
`/#keep` Cache API preloading, `/connect/tidy` hidden pages, and per-plugin
manifests and icons. Worse, Connect's own code lived in monolithic packages
(`cloud` held both the Worker and the Hub UI and even depended on `app`;
`protocol` bundled eight unrelated contracts; `plugin` mixed Node server code
with React UI code), so boundaries existed only in prose rather than at the
package and lint level.

## Decision

### 1. A Plugin UI runs only inside a Hub frame, speaking only the Host contract

A Plugin UI is never served as a standalone website or PWA on its own
subdomain. Connect Hub owns the app shell and hosts each active Plugin inside
an isolated iframe slot.

- **One communication channel everywhere.** A Plugin UI never talks to Cloud,
  holds a cookie, knows a zone or URL, or chooses between "direct" and "relay"
  transports. Every call a Plugin UI makes to the outside world — calling a
  Plugin action or stream on a Computer, reading Files, following live Computer
  status, using Phone capabilities, running Chat, or receiving theme/insets —
  passes over the iframe `MessagePort` speaking `contracts/host` (`HostRpc`).
  The Hub forwards Computer calls to Cloud on the You line; Cloud forwards them
  signed to the Computer ([ADR 0041](./0041-three-boxes-three-lines-always-through-the-worker.md)).
- **Web isolation over web offline.** On the web, the Hub renders each Plugin
  inside a sandboxed iframe (`sandbox="allow-scripts"`) with an opaque origin
  for strict isolation. Because a sandboxed iframe has no durable storage, the
  web app does not guarantee offline persistence for Plugin data.
- **Native shells guarantee offline.** In Connect's native Shells (iOS,
  Android, and later Desktop), the Shell downloads the Hub and each Plugin UI
  bundle and serves each Plugin on its own isolated local origin
  ([ADR 0061](./0061-the-phone-app-installs-the-hub-and-every-plugin-page.md)).
  The Plugin UI still speaks only `contracts/host`, while its dedicated local
  origin keeps persistent OPFS SQLite Replicas for full offline support.

### 2. Connect splits into explicit contracts, boxes and runtime kits

Every boundary in Connect is a separate workspace package whose `package.json`
makes forbidden imports impossible and whose dependency graph can be inspected
visually in DevTools' Monoverse tool:

```text
apps/connect/
  contracts/
    plugin/        # Plugin.define, Actions, Risk, Tables, plugin.json, tables.json, Status
    cloud/         # Heartbeat (CLI↔Cloud), Forward & mayCall, Live line, Hub API, MCP, Releases
    host/          # Hub ↔ Plugin iframe wire: HostRpc (calls, status, files, phone, chat, theme, tidy)
  cloud/           # Pure Cloudflare Worker (D1, Heartbeat, Forward, Hub API, MCP) — no React, no Hub
  hub/             # Pure Connect Web App (Kabuki Device→Account tree, iframe Host, Shell Plugins) — no Worker/D1
  cli/             # Computer daemon — published as @kestack/connect
  kit/
    server/        # Node/SQLite Plugin server kit (Plugin.server, table, files, test)
    ui/            # Browser/React Plugin UI kit (Plugin.ui, Page, OPFS/Replica, Host client)
    plugin/        # Thin facade — published as @kestack/connect-plugin
  deploy/          # Thin Cloudflare composition: bundles cloud + hub into the one Worker (Vite + Alchemy)
  shell/           # Native Shell wrapper (renamed from app/: iOS/Android Capacitor, later Desktop)
  plugins/         # Independent Plugins (depend only on @kestack/connect-plugin)
  dev/             # Local multi-box dev runner and E2E integration tests
```

- **Only two packages are published:** `@kestack/connect` (`cli`) and
  `@kestack/connect-plugin` (`kit/plugin`, bundling its private contract/kit
  dependencies). Every other package in `apps/connect/` is `"private": true`.
- **Clean dependency direction:**
  - `contracts/plugin` depends on no other Connect package.
  - `contracts/cloud` and `contracts/host` depend only on `contracts/plugin`
    and never on each other.
  - `cloud` and `hub` never depend on each other; only `deploy` composes them
    into one Cloudflare Worker.
  - `kit/server` (Node) depends only on `contracts/plugin`; `kit/ui` (Browser)
    depends only on `contracts/plugin` and `contracts/host` — never on
    `contracts/cloud`.
  - `shell` wraps the Hub bundle; neither `cloud` nor `hub` depends on `shell`.
  - `plugins/*` depend only on `@kestack/connect-plugin`.

### 3. Kabuki trees behind thin RPC layers

Every long-lived frontend and server box (`hub`, `cli`, `kit/ui`, and every
Plugin's `server/` and `ui/`) uses the `kabuki` Monoverse preset and follows
`kabuki-guidelines`:

- State lives in a Kabuki Actor tree with a single owning Actor per state.
- Server RPC/MCP/HTTP handlers are thin wire adapters that change state only
  through Actor Operations (`send` + bounded `until`) and never write Actor
  state directly.
- Pure contracts, libraries, thin deployment glue and stateless Cloudflare
  Worker handlers use the `default` Monoverse preset.

## Considered Options

- **Keep `<plugin>-plugin.<zone>` subdomains for web offline:** rejected.
  Sharing the parent cookie domain weakens isolation, forces dual transports
  (`direct` vs `relay`) into every Plugin UI, and leaks Cloud concerns into
  the Plugin UI kit.
- **Keep `cloud`, `hub` and `deploy` in one package with Monoverse folder
  rules only:** rejected. Folder rules are invisible at the `package.json`
  level, allow Node/Worker/React/Capacitor dependencies to mingle in one
  manifest, and cannot be visualized cleanly as a package dependency graph.
- **Publish every contract and kit package separately:** rejected. External
  plugin authors only need `@kestack/connect-plugin` and users only install
  `@kestack/connect`; keeping internal contracts and split kits private lets
  Connect evolve cleanly while still enforcing hard package boundaries inside
  the monorepo.

## Consequences

- `kit/ui` drops all Cloud/door URLs, subdomain checks, direct fetch logic,
  and `/connect/computers` cookie auth — every request goes through `HostRpc`.
- `cloud` drops `<plugin>-plugin.<zone>` subdomain routing, per-plugin
  manifests/icons, and `/connect/tidy`; Cloud serves `connect.<zone>` (Hub,
  Hub API, Heartbeat, Forward endpoints called by the Hub on behalf of framed
  plugins, Bundle downloads for native Shells, and `/mcp`).
- Web users get stronger iframe sandboxing for Plugins at the cost of no
  guaranteed offline Plugin persistence in a plain browser; native Shell users
  keep full OPFS offline persistence.
- Package boundaries are enforced naturally by `package.json` dependencies and
  TypeScript, and inspected visually through a collapsed package-level view in
  DevTools' Monoverse tool (workspace-level lint rules in
  `monoverse.workspace.json` can be layered on later if needed).
