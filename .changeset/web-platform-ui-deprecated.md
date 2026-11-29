---
'@kestack/web-platform': patch
---

Breaking: the UI apps draw with today moves from `ui` to `ui-deprecated`, so `ui` can hold the new UI. Every import changes its path and nothing else: `@kestack/web-platform/ui/theme` becomes `@kestack/web-platform/ui-deprecated/theme`, and the same for `ui/theme/*.css`, `ui/components/*`, `ui/components/hooks/*`, `ui/components/utils`, `ui/components/scroll-styles`, `ui/components/shadow-dom`, `ui/viewers/*` and `ui/input`. An app's stylesheet now imports `@kestack/web-platform/ui-deprecated/theme/global.css`. Laymos no longer checks the package, and its gesture stories are gone with it; Monoverse checks `src/ui`.
