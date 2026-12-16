---
'@kestack/connect': patch
'@kestack/connect-cloud': patch
'@kestack/connect-hub': patch
'@kestack/connect-deploy': patch
'@kestack/connect-cloud-contract': patch
'@kestack/connect-plugin-contract': patch
---

A Computer updates when its User taps Update, never by itself.

- Connect tells Cloud the generation of each Cloud contract it was built with. When Cloud changed one it uses, Cloud refuses that Computer's calls but the update call, and the Hub shows **Update required** on that Computer only.
- When Cloud has a newer Connect or newer apps, the Hub shows **Update**. Apps no longer switch to a newer Release on their own: they switch when the User taps Update, or when Connect starts.
- On Update, Connect switches every app to its newest Release, checking its tables as before. When Connect itself is behind, it stops cleanly and exits with 75, so its launcher starts the newest one; without a launcher it says how to update.
