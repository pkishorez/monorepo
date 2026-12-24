# @kestack/workbench

## 0.0.20

### Patch Changes

- [#181](https://github.com/pkishorez/monorepo/pull/181) [`201d034`](https://github.com/pkishorez/monorepo/commit/201d034662f9b4669dc9b4c5f49be05295390d6f) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New `@kestack/workbench`: a project's one `workbench.ts` describes every app with `app()` and `workbench()`, alone or in a group. An app is a program (`command`) or files (`staticSite`, with `routes` to other apps), in one or several `ways` of running it, each with its `env`, `secret()`s and `data`. `Definition` is the Schema DevTools reads it with.

  DevTools has a Workbench in its Sidebar: a project, its worktrees, the apps in one, and each app's own page, as screens over one another. A project is added by picking its folder, those with a `workbench.ts` first, and only worktrees still on the computer are listed. Each app, a group or the whole worktree is started and stopped there: a start always builds, a running app opens in the browser, a failed one says why, and its page shows the log of its latest run with links to click. An app others need says so while it is stopped. Every app stops when DevTools does.

  Agents do the same over MCP: `workbench_projects`, `workbench_add_project`, `workbench_apps`, `workbench_start`, `workbench_stop`, `workbench_log` and `workbench_delete`. A secret is typed once for a project in DevTools, and no agent sees it.

  A running web app, any `staticSite` or a program with `serves: 'web-app'`, has browsers: DevTools opens as many as asked, without a window, each with its own sign-in, and shows the page live to click and type in. **Open in Chrome** opens the same running page in Chrome's remote view. Chrome is downloaded once, on first use. Each browser is a Kabuki Session named for where it runs, such as `browser-1.ui.connect.main.shop`. Agents use them with `workbench_browser_open`, `workbench_browser_run`, `workbench_browser_screenshot`, `workbench_browser_log` and `workbench_browser_close`. On a Mac only, for now.
