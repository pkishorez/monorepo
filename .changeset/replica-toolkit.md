---
'@kestack/replica-toolkit': patch
---

A slow mutation no longer holds back its list: rows that sync brings while the backend works show at once, and only the answer itself is swapped in as one step. A mutation that fails undoes its own changes and never another mutation's.

In a Collection or Single without `version`, a mutation's answer that is left out because sync changed its row meanwhile now makes the source refresh, so a saved change no longer goes from the screen until the next sync.

A Single has `effect.latest(args)`: it fetches again, waits for the answer and gives it. A `snapshot` right after a `refresh` could still give the old value.

`Sync.oldToNew` can be given `subscribe` alone, for a backend whose stream begins with every row after `after`: the first batch is the catch-up, so no `fetch` that says the same is needed.
