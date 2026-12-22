---
'@kestack/workbench': patch
'@kestack/devtools': patch
---

New `@kestack/workbench`: a project's one `workbench.ts` describes every app with `app()` and `workbench()`, alone or in a group. An app is a program (`command`) or files (`staticSite`, with `routes` to other apps), in one or several `ways` of running it, each with its `env`, `secret()`s and `data`. `Definition` is the Schema DevTools reads it with. DevTools starts its Workbench: `workbench_add_project` adds a git project, and `workbench_projects` lists each project's worktrees and the `workbench.ts` files in each.
