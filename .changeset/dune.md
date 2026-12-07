---
'@kestack/dune': patch
---

First release. `@kestack/dune` draws real, interactive HTML into a canvas and lights it with shaders, on Chromium's HTML-in-Canvas API.

**Minor**

- `defineEffect` writes an Effect as one GLSL function with typed Params.
- `lighting` is one such Effect: a pointer light with shadows, ambient light, and colours that keep their hue.
- `@kestack/dune/react` has `<HtmlCanvas>`, and `<Lamp>` to make any element a light source.

**Patch**

- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing changes for code that does not ask for it.
