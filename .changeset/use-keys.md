---
'@kestack/use-keys': patch
---

A component draws again only when what it reads of the keyboard changes.

**Minor**

- `keys.useMoves()` gives `enter` and `leave` alone, the same functions on every draw, and never draws again as the user moves. Its type is `Moves`.
- `keys.useVim()` gives Vim Mode alone, drawing again only as it turns on or off. Its type is `VimMode`.
- `keys.useSurface(name, { enabled: false })` reads the Surface as Off and draws nothing again, for one of many popups sharing a Surface while it is closed.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.

**Patch**

- `useAvailableActions` gives the same list, and each Action the same `run`, while what works stays the same, so adding or removing a Handler for an Action already working no longer redraws a help sheet or palette.
- A Handler mounting tells the store once, not twice, and each Binding's words are worked out once.
