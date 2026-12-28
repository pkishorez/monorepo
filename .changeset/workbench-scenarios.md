---
'@kestack/workbench': patch
'@kestack/devtools': patch
---

**Scenarios**: a walkthrough of a project's real apps, written as code and played by the Workbench, with a picture after each step.

- `scenario(name, async (run) => …)` from `@kestack/workbench/scenario` is the default export of a file. `run` starts and stops apps, opens browsers with Playwright's own `Page`, changes code to make an update, and reads an Instance's data folder. `run.step` names each part.
- `workbench(apps, { scenarios: { groups, prepare } })` says where those of each group of apps are, and what readies the code for them. A group that says `together` plays its Scenarios at the same time, on apps that stay up for the next play.
- They play in a copy of the worktree with addresses and data of its own, uncommitted changes included, so nothing that runs is touched. Unless they play together, one plays at a time, from nothing; the first that fails ends the run and leaves its apps and browsers open to look at.
- Each group of a worktree's apps in DevTools ends with **Tests**: play one or all, and see each step, its time and its pictures, which open in a gallery to go through one by one. In a terminal it is `devtools scenarios`, given names, a group or nothing, and over MCP `workbench_scenarios`, `workbench_scenario_play` and `workbench_scenario_stop`.
- An app is built only once the apps it uses answer. A build no longer replaces the files of a shared package while another app is still starting on them.
