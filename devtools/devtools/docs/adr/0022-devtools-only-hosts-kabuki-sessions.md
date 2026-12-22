# DevTools only hosts Kabuki Sessions

**Status:** accepted, except that DevTools starts no app: [ADR 0023](./0023-the-workbench-runs-a-projects-apps.md)
replaces that part, and
[ADR 0024](./0024-the-workbench-opens-browsers-without-a-window.md) the part
about Playwright. Replaces
[ADR 0016](./0016-devtools-is-a-server-an-mcp-a-ui-and-a-cli.md),
[ADR 0017](./0017-a-kabuki-core-runs-fake-apps.md),
[ADR 0018](./0018-a-fake-app-has-a-page-and-is-remembered.md),
[ADR 0019](./0019-a-fake-app-page-is-the-app-beside-its-panel.md),
[ADR 0020](./0020-a-fake-app-build-is-kept-until-removed.md),
[ADR 0021](./0021-a-fake-app-is-added-from-a-projects-worktree.md), and the
shots of [ADR 0015](./0015-devtools-is-only-kabuki-until-a-new-portal.md)

DevTools had grown into a place to keep git repositories, review pull
requests, build apps in fake mode and take pictures of their Scenes. None of
that is what a person or an agent comes to DevTools for. They come to see a
Kabuki app run and drive it.

- **DevTools hosts Kabuki Sessions, and nothing else.** The server serves
  [@kestack/devtools-kabuki](../../../kabuki/README.md)'s routes and MCP
  tools, and the browser app. It has no RPC of its own, no table and no
  service.
- **The browser app is a Sidebar with one section, Kabuki apps.** It lists
  the live Kabuki Sessions, grouped by app, each with its status. A Session
  opens its page, `/kabuki-apps/<name>`, which places the Kabuki
  Inspector for it. Home says how an app shows up there.
- **Removed:** Projects, worktrees, pull request reviews, Fake Apps and
  their builds, shots, the folder picker, the `devtools kabuki` command and
  the MCP tools `kabuki_start_fake_app`, `kabuki_get_fake_apps`,
  `kabuki_get_fake_app_scenes` and `kabuki_take_shots`.
- **An app runs as it always does.** Run it with `pnpm dev` and open it in a
  browser while DevTools runs: it dials DevTools as a Kabuki Session, and its
  Scenes play from the Inspector or `kabuki_play`.

## Consequences

- `devtools` only starts the server. `@kestack/devtools` ships no
  Playwright.
- A picture of a Scene, or a fake build served by DevTools, is gone until
  something needs it again; it comes back as its own decision.
