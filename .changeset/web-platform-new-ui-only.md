---
'@kestack/web-platform': patch
---

Apps now need only the new UI: one stylesheet, and no Recipes. The deprecated UI stays only for DevTools.

**Breaking**

- Import `@kestack/web-platform/ui/styles.css` in your app's stylesheet instead of `ui-deprecated/theme/global.css`, `ui/fonts.css` and `ui/foundations.css`. The `keyboard:`, `touch:`, `focus-visible:` and `focus-within:` variants, `focus-ring` and the page's base are now in the foundations. A page that still draws a few deprecated parts beside the new UI adds `ui-deprecated/theme/beside.css`.
- `recipes/*` is gone:
  - `recipes/account-switcher` is now `ui/blocks/account-switcher`, drawn with the new UI. Its exports are unchanged.
  - `recipes/swipe-row` is now `ui/blocks/swipe-row`. `SwipeRow` no longer takes `sounds`: it only buzzes.
  - `recipes/devtools` (`DevtoolsDialog`, `DevtoolsDock`, `DockLayout`) is now `@kestack/devtools-kabuki/dock`.
  - `recipes/image-viewer`, `recipes/touch-layers` and `recipes/local-sign-in` are removed, with no replacement.
- `ui-deprecated/viewers/*` is gone. `json`, `diff-viewer` and `source-viewer` are now `@kestack/devtools-kabuki/viewers/*`. `source-explorer`, `git-changes` and `file-tree` are removed, with no replacement. `ui-deprecated/theme/shiki.css` moved with the source viewer.
- `ui-deprecated/input` is gone. `DEVICE_SCRIPT` is now in `ui/foundations`. `useDevice`, `play` and the sounds are removed. Import the gestures from `@kestack/use-gesture`.
- `FontPreload`, `themeFromCookies` and `THEME_COOKIE` moved from `ui-deprecated/theme` to `theme`. The cookie is still `kui-theme`, with the same values. `ui-deprecated/theme` keeps only `createTheme`.
- The `use-effect-ts` peer dependency is dropped, and with the viewers so are CodeMirror, Shiki and `@uiw/react-json-view`.

**New**

- `ui/components/avatar`: `Avatar`, a person as a circle, their picture or their initial.
- The PWA's Install and Update prompts are drawn with the new UI's Drawer, Button and Toast.
