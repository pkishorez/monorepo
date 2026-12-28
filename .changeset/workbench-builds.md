---
'@kestack/devtools': patch
---

**The Workbench builds an app only when the code changed.** A start of unchanged code takes as long as the app itself takes to start.

- What is not committed counts as a change. A build that failed is tried again.
- **Build and start**, and **Build and restart**, behind the "⋯" of an app or a group, always build. An agent gives `rebuild` to `workbench_start`, and a terminal `--rebuild` to `devtools scenarios`.
- `workbench.ts` is read again only when it, or a file it imports, changed.
