---
'@kestack/web-platform': patch
---

Adds the Sidebar block, `@kestack/web-platform/ui/blocks/sidebar`: a column from a breakpoint and, below it, a drawer a swipe pulls out under the finger (use-gesture's `useSidebar`), with `Sidebar`, `SidebarTrigger`, `SidebarPanel`, `SidebarDrawer`, `SidebarClose`, `useSidebarState`, and the rail's `SidebarSection`, `SidebarGroup` and `SidebarLink`, whose bar slides to the current link. Adds a depth foundation: `shadow-sheet`, `shadow-edge` and `shadow-drawer` over `--elevation-*` variables, a ring of light in dark themes, and `--hairline`. A Drawer's sheet pulled up past open now gives with capped tension, at most 20px, its surface running on below it so no gap shows.
