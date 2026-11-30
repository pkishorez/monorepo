---
'@kestack/kabuki': patch
---

Routing is reorganized into three parts, and the Router's View carries only what an app reads. Apps keep working as they are.

**Changed**

- `Router.view(router, AppView)` gives the View with `startAt` and `href` only. `routes`, `fill`, `seed` and `restoreScroll`, which only Start's server and client read, are no longer on it.

**Internal**

- `routing/capabilities` is gone: Navigation is in `routing/route`, and Loading, the page Query and the pages a Route brings are in `routing/page/loading`.
- The Router is split into its Actor, `router/actor`, and its View, `router/view`.
- What a server needs of the Router is `serving(router, view)`, which `Start.app` keeps.
