---
'@kestack/kabuki': patch
'@kestack/devtools-kabuki': patch
---

Kabuki's live Instance is now the truth (ADR 0057). Each Instance holds its own data, a Message goes straight to it, and only its View draws again. `runtime.snapshot` is read from the Instances when asked. Breaking: `Address`, `History`, `SavedHistory`, `Snapshot.next` and `runtime.follow` are gone. Use `Path`, `Snapshot.replay`, `runtime.restore`, and `runtime.apply` on a Runtime in `mode: 'snapshot'`. The React App keeps no History: `seek` and `fork` take a Snapshot, and a hot reload carries on from the Snapshot it left. `registry` is now exported from `@kestack/kabuki/react`. DevTools' Recorder keeps the History as one line, so the Inspector drops its Branch picker and the MCP timeline reads that line in order.
