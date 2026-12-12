---
'@kestack/monoverse': patch
'@kestack/kabuki': patch
---

- monoverse: `no-comments` and `monoverse lint` accept a `/** */` on a member of a type that something exported names, such as the options type of an exported function's parameter, even when that type is not exported by name.
- kabuki: the options of `Page.define`, `Start.app`, `Actor.define` and the rest carry their editor notes again, shown on hover.
