---
'@kestack/cli-platform': patch
'@kestack/connect': patch
'@kestack/connect-cloud-server': patch
'@kestack/connect-server': patch
'@kestack/connect-cloud-ui': patch
---

Run locally, each part of Connect takes its addresses only from its env: `PORT`, `CLOUD_URL` and `AUTH_URL`, with no default. The Cloud UI is built with `VITE_CLOUD_URL`, Cloud's whole address or a path such as `/cloud`. The Launcher and the Connect server always listen on a free port. `KESTACK_HOME` puts a kestack program's files in a folder of your choice, so several Launchers run side by side, and the repo's `workbench.ts` describes them all.
