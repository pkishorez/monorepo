---
'@kestack/workbench': patch
'@kestack/devtools': patch
---

New `@kestack/workbench`: a project's one `workbench.ts` describes every app with `app()` and `workbench()`, alone or in a group. An app is a program (`command`) or files (`staticSite`, with `routes` to other apps), in one or several `ways` of running it, each with its `env`, `secret()`s and `data`. `Definition` is the Schema DevTools reads it with.

DevTools has a Workbench in its Sidebar: a project, its worktrees, the apps in one, and each app's own page, as screens over one another. A project is added by picking its folder, those with a `workbench.ts` first, and only worktrees still on the computer are listed. Each app, a group or the whole worktree is started and stopped there: a start always builds, a running app opens in the browser, a failed one says why, and its page shows the log of its latest run with links to click. An app others need says so while it is stopped. Every app stops when DevTools does.

Agents do the same over MCP: `workbench_projects`, `workbench_add_project`, `workbench_apps`, `workbench_start`, `workbench_stop`, `workbench_log` and `workbench_delete`. A secret is typed once for a project in DevTools, and no agent sees it.
