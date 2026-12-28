---
'@kestack/devtools': patch
---

**The Workbench builds an app only when the code changed.** A start of unchanged code takes as long as the app itself takes to start.

- What is not committed counts as a change. A build that failed is tried again.
- **Build and start**, and **Build and restart**, behind the "⋯" of an app or a group, always build. An agent gives `rebuild` to `workbench_start`, and a terminal `--rebuild` to `devtools scenarios`.
- `workbench.ts` is read again only when it, or a file it imports, changed.
- Scenarios build and start each app once in a play. What is saved meanwhile counts for the next one.
- The Instances of one app share a build. **Breaking:** a `build` is no longer given `PORT`, `HOST`, `PORTLESS_URL` or the app's data folder, only its command is.
- `devtools scenarios` follows a play to its end when DevTools misses an answer, in place of saying that DevTools isn’t running.
