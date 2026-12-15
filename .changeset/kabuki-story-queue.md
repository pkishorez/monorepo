---
'@kestack/kabuki': patch
---

Playing a Story runs the app's work at once instead of waiting on browser timers, so a Story plays about three times faster in a browser. What `reopen` is given as `provide` now also reaches the app's own work, not only its Layer.
