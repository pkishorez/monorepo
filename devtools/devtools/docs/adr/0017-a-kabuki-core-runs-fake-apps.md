# A Kabuki core runs Fake Apps

**Status:** accepted; what is kept, and rebuilding one that runs, replaced by
[0018](0018-a-fake-app-has-a-page-and-is-remembered.md); where builds go, and
how long they are kept, replaced by
[0020](0020-a-fake-app-build-is-kept-until-removed.md); Fake Apps outside any
project, and an empty Home, replaced by
[0021](0021-a-fake-app-is-added-from-a-projects-worktree.md). Replaced by [ADR 0022](./0022-devtools-only-hosts-kabuki-sessions.md)

DevTools runs any app in fake mode, so a person can open it and an agent can
read its Stories and take its pictures without starting a dev server.

- **The server has a Kabuki core**, in `server/kabuki`. `FakeApps` holds what
  is running, and each `FakeApp` is its child. MCP and RPC call its
  Operations and hold nothing themselves.
- **A Fake App is a folder with a `build:fake` script.** Starting one runs
  `node --run build:fake -- --base /fakes/<id>/ --outDir <temp>` in it, and
  DevTools serves what was built at `/fakes/<id>/` on its own port. The id
  comes from the package's name.
- **A Fake App is there or it is not.** It is listed once its build is done,
  and then its URL works. A failed build leaves nothing. There is no status
  to ask for: starting one streams the build until it runs.
- **Starting one that runs changes nothing.** To run newer code, stop it and
  start it again. A build ends when the one who asked for it leaves.
- **Nothing is kept.** The list is in memory, and a build is deleted when its
  app stops or DevTools does.
- **DevTools is itself a Fake App**: it has a `build:fake`, Fakes and Stories.

## Considered Options

- **A dev server for each app, behind a proxy**: rejected. It needs a process
  and a port for each, and a wait for each to be ready. A built folder needs
  none of them.
- **A subdomain for each app**: rejected. A tunnel to this machine carries one
  host, and a path passes through it.
- **Fake Apps inside a project**: rejected. A folder is enough to run one, and
  it can be anywhere.

## Consequences

- Replaces the parts of ADR 0016 about projects and worktrees in the UI and on
  RPC. They are to be designed again; until then Home is empty.
- `kabuki_take_shots` replaces `kabuki_shots`, and takes a folder, not a URL.
  `devtools kabuki <url> --shots` stays for an app DevTools does not run.
- An app must put Vite's base before its own paths, its Router's too.
