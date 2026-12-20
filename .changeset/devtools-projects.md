---
'@kestack/devtools': patch
---

DevTools keeps your Projects, and adds a Fake App from one.

- Home lists your Projects: the git repositories you added, each with its folder, how many worktrees and how many Fake Apps it has. **Add a project** browses the folders of this computer and opens the top folder of a repository. Its "⋯" Removes it; its Fake Apps stay. They are kept in `projects.json`, and the first time they are made from the apps DevTools keeps.
- **Add an app** steps through a Project, one of its worktrees and one of its packages: Fake Apps, with a `build:fake` script, on top. It replaces typing a folder.
- Fake Apps are listed under their Project and worktree, and the rest under Other.
- Worktrees, branches and packages are read from the files of `.git` and of the workspace, with no `git` process.
- New RPCs: `ListFolders`, `AddProject`, `RemoveProject`, `ListWorktrees` and `ListPackages`. `WatchFakeApps` answers `projects`, and each app's `where` has `repository`.
