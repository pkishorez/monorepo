---
'@kestack/devtools': patch
'@kestack/devtools-kabuki': patch
'@kestack/plugin-background-sync': patch
---

DevTools routes with `routes.ts` and `Router.mount` from the new Kabuki routing; its Monoverse and Kabuki screens are plain Actors, and the reload button reaches the header through a Toolbar portal. The DevTools Kabuki README shows `Start.app({ routed })`, and Background Sync's README imports `runServiceWorker` from `@kestack/kabuki/pwa/worker`.
