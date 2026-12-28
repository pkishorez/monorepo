---
'@kestack/workbench': patch
'@kestack/devtools': patch
---

**Scenarios**: a walkthrough of a project's real apps, written as code and played by the Workbench, with a picture after each step.

- `scenario(name, async (run) => …)` from `@kestack/workbench/scenario` is the default export of a file. `run` starts apps, opens browsers with Playwright's own `Page`, and reads an Instance's data folder. `run.step` names each part.
- `workbench(apps, { scenarios: { connect: 'scenarios/index.ts' } })` names the file that lists those of each group of apps, in `Sections`: each has a name, a line on what it is about, and its Scenarios.
- They play on the running apps of the worktree, those of a Section at the same time. An app is started again only when its code changed, with its data kept. What a Scenario adds, such as a browser or a Computer, is its own: it goes once the Scenario passes, and stays to look at when it fails.
- Each group of a worktree's apps in DevTools ends with **Tests**: its Sections one after another. Play one, a Section or all, and see each step, its time and a picture of every browser by its name, which open in a gallery to go through one by one. In a terminal it is `devtools scenarios`, given names, a Section, a group or nothing, and over MCP `workbench_scenarios`, `workbench_scenario_play` and `workbench_scenario_stop`.
- An app is built only once the apps it uses answer. A build no longer replaces the files of a shared package while another app is still starting on them.
