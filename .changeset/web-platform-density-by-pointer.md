---
'@kestack/web-platform': patch
---

Density follows the pointer. The new UI keeps a thumb's sizes on touch (44px controls, 16px field text) and takes shadcn's under a mouse or a trackpad (36px controls, 32px small ones and menu items, 14px control text), through a new `density` foundation: `h-control`, `h-control-sm`, `h-control-xs`, `min-h-item`, `min-h-row`, `min-h-row-2` and `text-control`, each switching under `(pointer: fine)` on its own, with `SIZES`, `CONTROL_TEXT` and `renderDensityCss` in `ui/foundations`. Every component and block now sizes from them.

- Button gains the sizes `sm`, `xs`, `icon-sm` and `title` (with `ButtonTitle`), the variants `quiet` and `surface`, and `flush="start" | "end"`, which sits a ghost button's label on the content's edge. Small sizes keep a 44px touch target with a band a mouse drops. Under a mouse, padding is shadcn's `px-2.5` and gaps `gap-1.5`.
- Input, Textarea, Select, Command and menu items set their text in `text-control`: 16px on touch, 14px under a mouse.
- List gains `ListText`, `ListTitle`, `ListCaption` and `ListCheck`. Rows are 44/36px and 56/48px, padded so a title and caption fill them exactly; a lead centers on a one-line row; ↑/↓ carry on across a screen's `ListSection`s. From 1024px a row's wash is inset and rounded, with its text on the gutter. `ListDot` defaults to `line="title"`.
- Rows, nav links and menu items take a faint wash, 5% of the text color (8% when current), with no change of text color.
- Sidebar gains `SidebarHeader` and a `render` prop on `SidebarTrigger` and `SidebarClose`; a section's path is set in the sans. Shell spaces a section after a top link itself, with a hairline in the rail.
- Monospace is for code alone, and apps compose components without restyling them: both rules are in `composition.md`, with a test that no component or block sets `font-mono`.
