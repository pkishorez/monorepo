---
'@kestack/workbench': patch
'@kestack/devtools': patch
---

New `@kestack/workbench`: `app()` and `workbench()` describe a project's apps in a `workbench.ts`, and `Definition` is the Schema DevTools reads it with. DevTools starts its Workbench: `workbench_add_project` adds a git project, and `workbench_projects` lists each project's worktrees and the `workbench.ts` files in each.
