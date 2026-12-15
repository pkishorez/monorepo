---
'@kestack/web-platform': patch
---

Round every corner by role instead of size: `rounded-control`, `rounded-surface`, `rounded-inset`, `rounded-card` and `rounded-sheet`, drawn from the theme's one radius so nested corners share a centre. Exports `CORNERS` and the gaps they nest by, and the theme picker's previews no longer turn into blobs in round themes.
