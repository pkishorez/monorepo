---
'@kestack/kabuki': patch
---

Add Direct HTML, a browser renderer with typed HTML and SVG, keyed Child Views and client routing. Import it through `@kestack/kabuki/direct/html` and `@kestack/kabuki/direct/html/routing`.

Reduce memory used by Actor subscriptions and Direct HTML bindings. Keyed Children take a shorter path through initialization while keeping the same Paths and Snapshot format.

Allocate Actor lifetimes only when needed and reuse prepared HTML for repeated conditional Views.

**Breaking:** The Preact and Snabbdom renderers are removed, with all subpaths under `@kestack/kabuki/preact` and `@kestack/kabuki/snabbdom`. Migrate those Views to React, Lit or Direct HTML. Use React or Lit for server rendering.

Reduce memory used by Direct HTML conditional text by sharing the parent View’s subscription.

Reduce Direct HTML memory use by sharing cleanup information across template clones, deferring Message senders and handling single Children without a list.

Check plain structs, lists and unions against their Schema faster. The same values are accepted and refused, with the same errors.

Use less memory and time for each Instance: its lifetime, `send` and subscriptions are made when first used.

Use less memory and time for each Direct HTML View: it watches its Instance itself and keeps event listeners on their elements.
