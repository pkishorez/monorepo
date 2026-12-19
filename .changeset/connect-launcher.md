---
'@kestack/connect-contracts': patch
'@kestack/connect-cloud': patch
'@kestack/connect': patch
'@kestack/connect-server': patch
---

**Minor**

- `npx @kestack/connect` signs a computer in, downloads the Connect its User chose, and keeps it running in the background. `status` says how it is doing, and `stop` stops it.
- A new Connect replaces the old one once it is downloaded. One that does not start is tried again, and Cloud hears why.
- Cloud keeps the Connect each User chose, and how each of their computers is doing.
- The Launcher may ask Cloud for `GetExpectedVersions` and `ReportComputer`, and Connect may ask the Launcher for `ReportReady` and `CheckForUpdate`.
