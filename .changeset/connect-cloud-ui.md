---
'@kestack/connect-cloud-ui': patch
---

**Minor**

- The first release to production: the Cloud UI signs you in, keeps your accounts, downloads Connect's screens, checks them and shows them. Until a first Computer is connected, it says how to connect one.
- It is a website, and an iOS and an Android app that sign in with the system's sheet and update themselves from the site. They carry the haptics plugin, so what you press in Connect is felt.
- When Connect itself breaks, its page offers **Reset Connect**: it gets the newest Connect, clears Connect's own copies on the device, and reloads. No App data is lost.
- Signed out, it opens on a globe that turns past your Computers, each held on the line of one phone. Touch it and it ripples. The theme is picked at its top right.
- Signing out leaves nothing of the account on the device, and neither does a sign-in that expired.
- Local development signs in without Google.
- Connect opens, updates and reloads behind one loader, the same as its splash screen on iOS and Android, and shows only once all of it is ready.
