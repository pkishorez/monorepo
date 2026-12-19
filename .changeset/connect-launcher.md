---
'@kestack/connect-contracts': patch
'@kestack/connect-cloud': patch
'@kestack/connect': patch
'@kestack/connect-server': patch
---

**Minor**

- `npx @kestack/connect` signs a computer in, downloads the Connect its User chose, and keeps it running in the background. `status` says how it is doing, and `stop` stops it.
- A new Connect replaces the old one once it is downloaded. One that does not start is tried again, and Cloud hears why.
- Connect makes the computer reachable through a free Cloudflare tunnel, and tells Cloud its name, version, and whether it is Online, with its address and key, or Offline, with why.
- Cloud keeps the Connect each User chose, and one record for each of their computers, written by the Launcher and by Connect.
- A User may stop a computer. Its Launcher then signs it out and stops Connect, and a new sign-in starts it again as the same computer.
- The Launcher may ask Cloud for `CheckIn`, Connect may ask Cloud for `UpdateComputer`, and Connect may ask the Launcher for `GetSetup` and `CheckWithCloud`.
