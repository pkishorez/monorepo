---
'@kestack/web-platform': patch
---

The Sidebar block can open five ways on a phone, and can stay a drawer at every width.

**Minor**

- `Sidebar` takes `effect`: `overlay` (the default and the old behavior), `push`, `reveal`, `scale` or `door`. Every effect but `overlay` moves the page, which goes in the new `SidebarContent`.
- `SidebarContent` is the page beside the sidebar. It moves and dims as the drawer opens, shuts the drawer on a tap, and is inert while the drawer is open. From the breakpoint up it is a plain element in the flow.
- `breakpoint="none"` keeps the sidebar a drawer at every width.
- Every effect follows the swipe, springs from where it is let go and can be caught mid-flight. Only `transform` and `opacity` change while it moves.
