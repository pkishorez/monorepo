---
'@kestack/replica-toolkit': patch
---

A slow mutation no longer holds back its list: rows that sync brings while the backend works show at once, and only the answer itself is swapped in as one step. A mutation that fails undoes its own changes and never another mutation's.

In a Collection or Single without `version`, a mutation's answer that is left out because sync changed its row meanwhile now makes the source refresh, so a saved change no longer goes from the screen until the next sync.
