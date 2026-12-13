---
'@kestack/connect': patch
---

`ke-connect releases` leaves out every folder whose name starts with `local-`. A Local Plugin runs only on the Computer that builds it, so a deploy never puts one on its release list, even when its folder sits beside the Official Plugins.
