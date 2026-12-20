---
'@kestack/devtools': patch
---

DevTools keeps each Fake App, and its build, until you Remove it.

- Fake Apps is one list: a row for each app, its package name, where it lives (repository, worktree, branch and path, or the folder outside git) and how many tabs it is open in. Tap a row to open its page; an app with no build is built there, shown as a rebuild is. Its "⋯" rebuilds it in place, opens it in a tab, copies its folder, or Removes it. **Add an app** opens the page of the folder's app.
- An app is its folder: the same app in two worktrees is two apps, each with its own id, which never changes, and its own build.
- Builds are kept in `builds/<id>/` in DevTools' folder (`~/.local/share/kestack/devtools/local/`), and served again when DevTools starts. A rebuild is swapped in only when it is done.
- The list is `fake-apps.json` there. The first time, DevTools takes `~/.kestack/devtools/recent-fake-apps.json`, giving each app an id.
- **Remove** replaces Stop: it forgets the app and deletes its build, asking first when a tab has it open. A row whose folder is gone says **Folder not found** and has **Remove** on it.
- Breaking: the `StopFakeApp` and `ForgetRecentFakeApp` RPCs, and the MCP tool `kabuki_stop_fake_app`, are gone. `AddFakeApp` and `RemoveFakeApp` are new, and `WatchFakeApps` answers `kept` instead of `recent`. `kabuki_start_fake_app` takes `again`, to build newer code.
- It needs Node 24 or later, as `@kestack/cli-platform` does.
