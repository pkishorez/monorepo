---
'@kestack/web-platform': patch
---

Tabs have two looks, `pill` and `highlight`. The `line` look is gone: a `TabsList` with `variant="line"` no longer type-checks; use the default `pill`, or `highlight` for the one row on a screen that should stand out.

A tab's mark now slides in 150ms on `ease-out`, not 200ms on `ease-in-out`, so it answers a press at once. With reduced motion it still jumps.

Only a finger or a pen scrubs a row of tabs. A mouse press no longer moves the mark; a click selects the tab, and the mark slides there once.
