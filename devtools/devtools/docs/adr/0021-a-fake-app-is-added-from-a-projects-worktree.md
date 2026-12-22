# A Fake App is added from a Project's worktree

**Status:** accepted. Replaced by [ADR 0022](./0022-devtools-only-hosts-kabuki-sessions.md)

Typing the path of an app is slow and easy to get wrong, and the same app lives
in several worktrees of one repository, some of them far from it on disk. What a
person knows is the repository, the worktree and the package.

- **A Project is a git repository**, kept by the folder of its main checkout in
  `projects.json`, beside `fake-apps.json` in DevTools' folder, with an id
  picked as an app's is. Home lists them. A Project is added from its top
  folder, found by browsing the folders of this computer from the home folder;
  only that folder can be opened. Removing a Project forgets it alone: its Fake
  Apps stay.
- **The first time, the Projects are made** from the repositories of the apps
  DevTools already keeps.
- **Add an app steps through a Project, a worktree and a package**, and the
  path above the list goes back. With one Project it starts at its worktrees.
  The path-typing dialog is gone.
- **Worktrees and packages are read from files**, with no `git` process: the
  linked worktrees from `.git/worktrees/*/gitdir`, each branch from its `HEAD`,
  and the packages from the globs of `pnpm-workspace.yaml`, else of
  `package.json`'s `workspaces`, else the repository is one package. A package
  is a Fake App when it has a `build:fake` script; the others are shown, and
  can't be picked. A worktree whose folder is gone is left out.
- **Fake Apps are listed by Project and worktree.** Apps outside every Project
  are under Other.
- **The server reads only a full path to a folder that is there**, resolved,
  and listens on loopback only, as before.

## Considered Options

- **Ask `git worktree list`**: rejected. A process for each read, when the
  answer is two small files per worktree.
- **A YAML library for `pnpm-workspace.yaml`**: rejected. Its `packages` list
  is all DevTools reads.
- **Find the packages by walking the whole repository**: rejected. The globs
  say where they are, and a walk is slow in a large repository.

## Consequences

- Replaces two parts of ADR 0017: "Fake Apps inside a project", rejected there,
  and "until then Home is empty". A Fake App is still its folder, and over MCP
  `kabuki_start_fake_app` still takes any folder inside an app.
- Adding an app by typing its folder is gone from the screen.
- `Where` carries `repository`, the folder of the main checkout, so an app is
  placed under its Project.
