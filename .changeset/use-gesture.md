---
'@kestack/use-gesture': patch
---

The README says a `GestureZone` needs a box of its own: iOS lets only a box cancel a touchmove, so a zone with `display: contents` loses its swipes to the browser.
