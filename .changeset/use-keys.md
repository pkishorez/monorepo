---
'@kestack/use-keys': patch
---

A component now draws again only when the part of the keyboard state it reads changes.

**Minor**

- `keys.useMoves()` gives only `enter` and `leave`. They are the same functions on every draw, and it never draws again as the user moves. Its type is `Moves`.
- `keys.useVim()` gives only Vim Mode. It draws again only when Vim Mode turns on or off. Its type is `VimMode`.
- `keys.useSurface(name, { enabled: false })` reads the Surface as Off and never draws again. Use it for one of many popups sharing a Surface while that popup is closed.

**Patch**

- `useAvailableActions` gives the same list, and each Action the same `run`, as long as the working Actions stay the same.
- Adding or removing a Handler for an Action that already works no longer redraws a help sheet or palette.
- A mounting Handler tells the store once, not twice.
- Each Binding's words are worked out once.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.
