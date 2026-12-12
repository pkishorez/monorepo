---
'@kestack/connect-protocol': patch
'@kestack/connect-plugin': patch
---

A Plugin page the phone installed says which Version it is and can update itself. Host RPC's state gains `installed` (the Version kept, when it was installed, a newer one found, what the Hub is busy with, and why it last failed), with `CheckForUpdate` and `UpdateNow`. The protocol names the Hub's Bundle, `HUB_BUNDLE_PATH`, `HUB_PAGE` and `isHubOnPhone`. The kit's `Host` gains `installed`, `checkForUpdate` and `updateNow`, and its About drawer shows the Version and when it was installed, with "Check for updates" and "Update now". `fakeConnect` gains `OpensOnPhone` and `DoorServesVersion`, and `fakeHost` takes `installed`. See ADR 0061.
