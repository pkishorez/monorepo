---
'@kestack/connect': minor
'@kestack/connect-plugin': minor
---

The CLI speaks to Connect only through the Cloud and Plugin contracts and ships them bundled. A Plugin's UI builds to one self-starting `ui.mjs` with `ui.css`, `index.html` and `assets/icon.svg`, and `check` refuses a UI a Hub frame can't run. `@kestack/connect/testing` starts a real Computer for tests. A Plugin page can restart its server on a Computer and shows whether its Computers are updating.
