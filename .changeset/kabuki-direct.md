---
'@kestack/kabuki': patch
---

Add Direct HTML, a browser renderer with typed HTML and SVG, keyed Child Views and client routing. Import it through `@kestack/kabuki/direct/html` and `@kestack/kabuki/direct/html/routing`.

Reduce memory used by Actor subscriptions and Direct HTML bindings. Keyed Children take a shorter path through initialization while keeping the same Paths and Snapshot format.

Allocate Actor lifetimes only when needed and reuse prepared HTML for repeated conditional Views.
