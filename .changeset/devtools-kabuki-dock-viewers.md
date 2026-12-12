---
'@kestack/devtools-kabuki': patch
---

Two new entry points, moved from `@kestack/web-platform`:

- `./dock`: `DevtoolsDock`, `DevtoolsDialog` and `DockLayout`, which were web-platform's `recipes/devtools`.
- `./viewers/*`: the `json`, `diff-viewer` and `source-viewer` viewers, which were web-platform's `ui-deprecated/viewers/*`.

The Inspector's `sources.css` now brings what its parts need on a page on the new UI, including its own status and chart colors.
