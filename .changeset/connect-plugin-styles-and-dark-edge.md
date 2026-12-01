---
'@kestack/web-platform': patch
'@kestack/connect-cloud': patch
---

- Connect: the App draws every class its Plugins' UIs use again. Its stylesheet read `plugins/*/src/ui` as a file name, so Tailwind scanned none of them, and a video's thumbnail stood at the image's own size.
- web-platform: in a dark theme the page beside an open drawer shows it has moved, with a brighter ring round its edge and a short black shadow onto the drawer (`--elevation-edge`).
