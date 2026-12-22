# A Fake App's build is kept until it is Removed

**Status:** accepted. Replaced by [ADR 0022](./0022-devtools-only-hosts-kabuki-sessions.md)

Rebuilding every app after each restart of DevTools costs minutes and gives
nothing: the code has not changed. And one app is often open from several git
worktrees at once.

- **An app is its folder.** Each folder is its own Fake App, with its own id
  and its own build. The id is picked once, from the package's name, `-2` and
  on for a second of that name, and kept with the folder, so it never changes
  and never passes to another folder. Rebuilding one never touches another.
- **The list is kept in DevTools' folder** of
  [@kestack/cli-platform](../../../../platform/cli-platform/README.md), app
  `devtools`, environment `local`: `fake-apps.json`, read with `Folder.json`.
  The first time, it takes `~/.kestack/devtools/recent-fake-apps.json`, giving
  each app an id. An app is in the list from when it is added, built or not.
- **A build is kept in `builds/<id>/` there**, and served again when DevTools
  starts. A rebuild goes into a folder beside it and is swapped in only when it
  is done; until then the old one serves.
- **Remove replaces Stop.** Removing an app forgets it and deletes its build;
  it asks first only when a tab has the app open. Nothing else stops a Fake
  App, so `StopFakeApp` and `kabuki_stop_fake_app` are gone; an agent builds
  newer code with `kabuki_start_fake_app` and `again`.
- **Each app says where it lives**: its repository, its worktree when not the
  main one, its branch and its path inside, read from `.git` on the server
  whenever the list is watched or the app is added or built. A folder that is
  gone is shown as not found, with Remove at hand.

## Considered Options

- **Keep builds in the system's temporary folder**: rejected. It is cleaned
  when it pleases, and the list would point at builds that are gone.
- **A table in a SQLite database**: rejected. A short list of apps is a JSON
  file.
- **Ask git for the branch with `git` itself**: rejected. A process for each
  app, each time the list is read; `.git` and `HEAD` are two small files.

## Consequences

- Replaces "Nothing is kept" and "a build is deleted when its app stops" of
  ADR 0017, and "the last eight folders are remembered" and "nothing starts by
  itself" of ADR 0018: every kept build is served when DevTools starts, though
  nothing is built by itself.
- Builds take disk until their apps are Removed.
