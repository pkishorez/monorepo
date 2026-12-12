---
'@kestack/web-platform': patch
---

The deprecated UI is gone. Every app draws with `ui/*`, and the Package's source is one tree of `ui`, `app` and `native`, told in `docs/story.md`.

**Breaking**

Removed, with what to use instead:

- `ui-deprecated/theme`: `createTheme` from `theme`, and `ui/styles.css` for the stylesheet.
- `ui-deprecated/theme/*.css` (`global.css`, `theme.css`, `sources.css`, `beside.css`, `typography.css`, `font-inter.css`): `ui/styles.css`, or `ui/foundations.css` and `ui/fonts.css` for a page that brings its own Tailwind.
- `ui-deprecated/components/*`: the component of the same job in `ui/components/*` or `ui/blocks/*`, such as `menu` for `dropdown-menu`, `segmented-control` for `toggle-group` and `resizable` for `resizable`.
- `ui-deprecated/components/hooks/use-mobile`, `use-element-width`, `use-scroll`, `utils`, `scroll-styles` and `shadow-dom`: `cn` from `ui/foundations`, `ScrollArea` from `ui/components/scroll-area`; the rest move into the app that uses them.
- The `.dark` class and `data-theme="dark"` on `<html>`: the theme is `data-ui-theme`, and Tailwind's `dark:` follows it.

**New**

- `ui/components/resizable`: `Resizable`, `ResizablePanel` and `ResizableHandle`, panes with a hairline between them that a drag moves.
- `Button` has an `icon-xs` size, 28px, for an icon inline or in a dense desktop tool.
- A `Command` inside a `PopoverContent` fills it: the popover drops its own padding.

Every other export is unchanged. The code has no comments now; what they said is in `docs/`.
