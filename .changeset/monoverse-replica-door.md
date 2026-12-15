---
'@kestack/monoverse': patch
---

The `kabuki` preset has a new door, `replica/`, at an app's or a feature's root, for what `@kestack/replica-toolkit` keeps. Every Actor below that root may import it. It may not import `react` or a storage door of `@kestack/replica-toolkit`, and a `replica/` inside an `actor-*/` may not be imported.
