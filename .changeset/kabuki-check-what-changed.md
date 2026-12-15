---
'@kestack/kabuki': patch
---

A new Model or new Props is checked only where it differs from the one it replaces, down to the items of a list, and a Message is checked once instead of three times. Renaming a board of 10,000 ids drops from 123µs to about 4µs, and changing one item of 500 from 247µs to about 9µs.
