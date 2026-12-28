---
'@kestack/devtools': patch
---

Isolated Scenes play in the browser, and DevTools shows how each Scene went.

- `Scene.for(Actor, { view })` takes the Actor's View, for a browser to draw it alone. `Scene.stage` plays an isolated Scene by opening its Actor alone in place of the app's root, drawn with that View; without one it fails with "give Scene.for(Account, { view }) to draw it alone". Headless is unchanged.
- `AppRuntime.reopen({ alone: { actor, view, input, props, emitted } })` makes and draws a Runtime of that Actor in place of the app's root, its Attachments still attached; a reopen without `alone` draws the app again. `before` now runs on the services the reopen built. `Drawing` has an optional `view`, and each renderer draws its root with it when given.
- DevTools' Scenes drawer groups the Scenes under **App** and **Actors**, each Actor's isolated Scenes under its name, and marks a played row ✓ or ✗, with the reason under a ✗.
- `kabuki_scenes` lists each Scene under its kind, `app` or `isolated`; `kabuki_play` plays both.
- A Fake App's screens list each Actor's isolated Scenes under **Actors**, after the app's.

**Breaking:** Stories are now Scenes, and an opening is written with `scene.opens`.

To move an app:

- Import `Scene` from `@kestack/kabuki/fake` in place of `Story`: `Scene.for`, `Scene.control`, `Scene.list`, `Scene.details`, `Scene.play`, `Scene.stage` and `Scene.headless` work as before. The types are renamed the same way: `Scene`, `SceneOf`, `SceneOptions`, `SceneSend`, `SceneChild`, `SceneRoute`, `ChildScenes`, `ListedScene`, `SceneDetails` and `ReportScene`.
- Write each opening, each entry of the list given to `FakeWorld.make`, with `scene.opens(name, options)`. Making the world fails, naming the Scene, when an entry is a plain `scene(…)`, or when `scene.opens` is used below the top.
- `FakeWorld.make(fakes, { stories })` is `{ scenes }`, and `world.stories` is `world.scenes`. A Report lists `scenes`, and its failure names its `scene`.
- Move each Actor's `stories/` folder to `scenes/`, exporting `scenes`, and `tests/stories.test.ts` to `tests/scenes.test.ts`. In `monoverse.json`, the exception from `**/stories/**` is from `**/scenes/**`.
- In DevTools, the Stories drawer is Scenes, the MCP tools `kabuki_stories` and `kabuki_get_fake_app_stories` are `kabuki_scenes` and `kabuki_get_fake_app_scenes`, `devtools kabuki --shots --story` is `--scene`, and `KabukiSession.stories` is `scenes`, failing with `SceneRefused`.

A Fake App's page is now the app itself beside its Panel.

- On a desktop the page covers the window, with no header: ← above the Panel on the left, open at Scenes, and the app's browser window filling the right, resized by the line between them. The window's bar has **Reload**, the path the app is at now, its size and **Rebuild**; Open in a tab and Copy folder are behind the "⋯". Beside ← are the app's name and where it lives.
- The size menu sets the window to Phone (390×844), Tablet (768×1024), Laptop (1280×800) or Fit, made smaller when it does not fit, and the window is centred in its column. Any edge or corner sizes it by hand, both sides moving, between 320×480 and the column.
- **Rebuild** keeps its width while it builds, a spinner for its icon and a line along the bar's bottom edge; the old build stays, dimmed, until the new one fades in. A failure turns the line red and the button to **Try again**, the reason in a popover. Nothing on the page moves.
- An open tab's page shows a spinner until DevTools hears the tab, not "closed".
- On a phone a slim bar holds ←, the app's name, Rebuild, ⋯ and **Panel**, and the app fills the screen under it; **Panel** opens the Panel as a sheet, with no title, closed by × or a drag down. The sheet takes taps and drags: it was drawn inside the floating buttons' row, which let no pointer through.
- The page no longer shows or takes screenshots, and no longer lists the app's open tabs. `kabuki_take_shots` and `devtools kabuki --shots` still take them. The server keeps no pictures: `/shots/<id>/<size>/<scene>.png` and the `WatchShots`, `BeginShots` and `EndShots` RPCs are gone.
- The app in the page dials DevTools as the session `beside-<id>`. It is not counted as a tab open, nor listed under **Open now**.
- **Open now** lists every tab open, of a Fake App or not, each opening its page at `/tabs/<name>`; `/fake-apps/<id>/tabs/<name>` is gone.
- An open tab's page opens at Scenes; an app not in fake mode shows Inside alone.

DevTools keeps each Fake App, and its build, until you Remove it.

- Fake Apps is one list: a row for each app, its package name, where it lives (repository, worktree, branch and path, or the folder outside git) and how many tabs it is open in. Tap a row to open its page; an app with no build is built there, shown as a rebuild is. Its "⋯" rebuilds it in place, opens it in a tab, copies its folder, or Removes it. **Add an app** opens the page of the folder's app.
- An app is its folder: the same app in two worktrees is two apps, each with its own id, which never changes, and its own build.
- Builds are kept in `builds/<id>/` in DevTools' folder (`~/.local/share/kestack/devtools/local/`), and served again when DevTools starts. A rebuild is swapped in only when it is done.
- The list is `fake-apps.json` there. The first time, DevTools takes `~/.kestack/devtools/recent-fake-apps.json`, giving each app an id.
- **Remove** replaces Stop: it forgets the app and deletes its build, asking first when a tab has it open. A row whose folder is gone says **Folder not found** and has **Remove** on it.
- **Breaking:** the `StopFakeApp` and `ForgetRecentFakeApp` RPCs, and the MCP tool `kabuki_stop_fake_app`, are gone. `AddFakeApp` and `RemoveFakeApp` are new, and `WatchFakeApps` answers `kept` instead of `recent`. `kabuki_start_fake_app` takes `again`, to build newer code.
- It needs Node 24 or later, as `@kestack/cli-platform` does.

DevTools keeps your Projects, and adds a Fake App from one.

- Home lists your Projects: the git repositories you added, each with its folder, how many worktrees and how many Fake Apps it has. **Add a project** browses the folders of this computer and opens the top folder of a repository. Its "⋯" Removes it; its Fake Apps stay. They are kept in `projects.json`, and the first time they are made from the apps DevTools keeps.
- **Add an app** steps through a Project, one of its worktrees and one of its packages: Fake Apps, with a `build:fake` script, on top. It replaces typing a folder.
- Fake Apps are listed under their Project and worktree, and the rest under Other.
- Worktrees, branches and packages are read from the files of `.git` and of the workspace, with no `git` process.
- New RPCs: `ListFolders`, `AddProject`, `RemoveProject`, `ListWorktrees` and `ListPackages`. `WatchFakeApps` answers `projects`, and each app's `where` has `repository`.

The folder picker and Add an app show each folder, worktree and package as a card that says what it is. A folder that is a git repository carries a Repository badge, Fake Apps stand apart from packages that can't be added, and long names and paths shorten instead of scrolling sideways. The breadcrumb folds its middle folders into "…" when they don't fit.

The folder picker hides dot folders until "Show hidden" is on, and remembers that until DevTools reloads. Both dialogs list their entries in one compact group and work like a command palette: the filter keeps focus, ↓/↑ or Ctrl+N/Ctrl+P move the highlight, Enter chooses, Backspace in an empty filter goes up, and Cmd/Ctrl+Enter opens the folder shown. Add an app now filters every step.

The server's services sit beside the core and the RPC handlers, so both import them from one place.

The server reads each project's open pull requests from GitHub, with the first gh account that can read the repository. It also reads a project's git: its worktrees' uncommitted changes, its branches and what each grew from, the commits on a branch, and the files and patches of a pull request, a worktree or two points compared. It only reads, and never writes to GitHub.

DevTools keeps what you reviewed, per file of each pull request, worktree or comparison, in a SQLite file beside its projects. Each mark holds the hash of the file's contents, so a file that changed since you marked it counts as unreviewed again, and the pull request list says how many files changed since your review.

Home lists the open pull requests of every project, grouped by project, newest first: those waiting on you by default, or those assigned to you, yours, or all of them. Tapping a project opens its page, with four tabs: its pull requests with a filter, the uncommitted changes of each worktree, two branches or commits compared, and its branches drawn as a tree of what grew from what, each with a Compare button. The project page says which GitHub account read the pull requests, or how to sign in when none can.

A pull request, a worktree's uncommitted changes, or two branches compared open one review page: the changed files as a tree of folders, where a chain of single folders is one row, beside the unchanged files dimmed or hidden. Each file has a Reviewed check and a Diff button; a folder's check marks every changed file in it, and says "3 of 7" or done. The diff opens beside the tree, or as its own screen on a phone with Previous and "Reviewed, next". A file changed since you reviewed it says so and counts as unreviewed again, and the page says how many you reviewed and how many changed since. Nothing is checked out: a pull request's diff comes from git's history. Every mark of a review is read, however many files it has.

A folder on the review page has a Diff button: it shows every changed file under the folder, each under a sticky header with its own Reviewed check. Files already reviewed start closed, and in a folder of more than 30 changed files every file starts closed. The server reads a diff of a folder as one patch per file.

The review page sits against the sidebar with its own header, unchanged files take less room, and every row shows hover and focus. Added and removed lines line up in columns. On Home, a project row shows its name and counts, with the folder in a tooltip, and the sections keep one rhythm.

A project whose origin uses an ssh host alias for GitHub, such as `git@github-work:org/repo.git`, shows its pull requests.

The review page is a file tree beside a diff. Each name takes its change's colour, and folders take the colour of what they hold. Unchanged files stay in the tree, dimmed. Each folder shows how many of its files are reviewed. A folder's Review opens its files one under another. "Viewed, next" moves through them, and j, k and v work from the keyboard. On a phone, the diff slides in from the right, and a swipe reviews a folder or marks a file. Marking a whole pull request reviewed now shows at once and is saved in one request.

The review page names files in the UI font, keeps its filters in a popover beside the Filter field, reloads the pull request in place, and opens a file it does not change to show its contents.

The review tree shows the whole repository around the changes, a failed git fetch shows git's error with Retry, and the bars of a diff scroll it like the rest of the pane.

The review tree follows the file under review, a right-click opens a folder with every folder inside it closed, and a file opens without asking GitHub again.

Marking the open file reviewed, from the diff header, the footer, the `v` key or the tree, now moves to the next changed file; unchecking never moves. Hiding unchanged files hides every one of them. Right-clicking a folder opens its first level, then everything inside it, then its first level again.

Home and a project's pull request tab show each pull request in full: its author, why it is on your list, when it was opened and updated, its size, its branches and how far your review is. A review hides unchanged files at first. Review filters, the Fake App window's size and the Panel's tab are kept on the device, in IndexedDB.

`CliPlatform` moves to `@kestack/cli-platform/node`, so the services' contracts and every Fake load in a page. The database Fake loads Node's SQLite only when it opens a file.

A pull request's review sends a verdict to GitHub, and every screen sees review progress as soon as it changes.

- The review page of a pull request has a **Review** button. It turns primary once every changed file is reviewed and no review was sent yet, and a line under the header says "You reviewed all N files." with **Approve or comment**. "Viewed, next" is no longer primary then.
- **Review** opens a dialog: Approve, Request changes or Comment, and a comment, needed for the last two. ⌘↵ or Ctrl+Enter sends. On your own pull request only Comment can be chosen.
- Sending waits for GitHub, the button showing a spinner at its own width. A refusal shows GitHub's reason and **Retry**, the comment kept. The comment is also kept when the dialog closes.
- The header, Home and the Project's pull requests say "You approved", "You requested changes" or "You commented", read from GitHub's latest reviews in the same `gh pr list` call.
- The server has a `SubmitReview` RPC that runs `gh pr review` as the project's account, the comment on stdin.
- Marking a file reviewed now updates Home and the Project's pull requests without a reload.

DevTools only hosts Kabuki apps now.

- The Sidebar has one section, **Kabuki apps**: every Kabuki Session open now, under its app's name, each with a dot for Connected or Reconnecting; one gone leaves the list. A new one shows up by itself. Tap one for its page, `/kabuki-apps/<name>`, with the Kabuki Inspector, its tree and Instance side by side and its tab kept on the device; while its Session is gone the page says **Gone, waiting for <name>** and picks it up again when that name dials back. Home says how an app shows up there.
- **Breaking:** Projects, pull request reviews, changes, the folder picker, Fake Apps and their builds, and shots are gone. So are the `/rpc` routes, `/fakes/<id>/`, `/fake-apps`, `/tabs/<name>` (now `/kabuki-apps/<name>`), the `devtools kabuki` command and the MCP tools `kabuki_start_fake_app`, `kabuki_get_fake_apps`, `kabuki_get_fake_app_scenes` and `kabuki_take_shots`. `devtools` only starts the server, and the package no longer depends on `playwright-core`.

The DevTools Server can be reached from your own production pages.

- `--token` (or `DEVTOOLS_TOKEN`): every dial must carry it, as `?token=` or `authorization: Bearer`, or is refused with 403.
- `--host` (repeatable, a comma list, or `DEVTOOLS_HOSTS`): another Host, such as a tunnel's, on which DevTools answers only `/kabuki/connect`. DevTools refuses to start with `--host` and no token.
- `--no-evaluate`: `js_eval` and the Console are refused. Code runs by default.

The Sidebar lists Kabuki apps as a file tree: each app a folder with its count, folded and unfolded with the keyboard and kept folded across reloads, its Sessions under it with a status dot and the page path. The page header shows the Session and its page.

- `devtools --origin` (or `DEVTOOLS_ORIGINS`) lets pages from another origin dial with no token, `https://*.example.com` standing for any subdomain; pages on this computer always may, and any other is refused. The Server builds one `KabukiSessions` and gives it to the Kabuki routes.

On a `--host` tunnel, DevTools also takes the dial at `/__devtools/kabuki/connect`, the path a page dials by default.

The Workbench shows the Kabuki programs it runs. Every command it runs is given `KABUKI_DEVTOOLS_URL`, `KABUKI_DEVTOOLS_INSTANCE` and, when DevTools has a token, `KABUKI_DEVTOOLS_TOKEN`, an Instance's page and `workbench_apps` list every Kabuki Session in it, and an icon tells a web page from a program.

The folder picker of **Add a project** is now web-platform's `FolderPicker`. The way to a deep folder stays on one line.
