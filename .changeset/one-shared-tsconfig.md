---
'@kestack/web-platform': patch
'@kestack/kabuki': patch
---

Every package typechecks under one shared `tsconfig.base.json`, reading its workspace dependencies' source. The Web Platform's optional props that a caller may pass `undefined` to say so (`?: T | undefined`), and its viewers' barrels import with file extensions. Kabuki's router writes a page's head tags with `appendChild`.
