---
'@kestack/monoverse': patch
'@kestack/dune': patch
---

- monoverse: `no-comments` lets through `/* glsl */` just before a template literal on the same line, which editors read to colour shader code.
- dune: its shader sources carry `/* glsl */` again.
