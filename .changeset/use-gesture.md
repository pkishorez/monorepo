---
'@kestack/use-gesture': patch
---

**Patch**

- A `GestureZone` given only `userSelect` lets its text be selected in Chrome and Safari too: its own `-webkit-user-select: none` no longer wins.
- The README says a `GestureZone` needs a box of its own: iOS lets only a box cancel a touchmove, so a zone with `display: contents` loses its swipes to the browser.
