---
'@kestack/web-platform': patch
---

web-platform no longer builds on `@kestack/use-keys`, which is retired.

**Breaking**

- `./recipes/keyboard` is gone: `KeysStatusBar`, `KeysHelp` and `SurfaceScrim`.
- `BindingKeys` and `recorded` are gone from `./ui-deprecated/input`.
- `./ui-deprecated/theme/global.css` no longer draws use-keys Surfaces.
- Drop `@kestack/use-keys` from your dependencies.
