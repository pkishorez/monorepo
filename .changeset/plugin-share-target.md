---
'@kestack/plugin-share-target': patch
---

A new package: links other apps share to yours, as an Effect service. `ShareTarget.support` is `Receives` in the iOS app (through a share extension, which `scripts/add-share-extension.rb` adds to the app's project with its App Group) and the Android app (through a SEND intent), with the links waiting, each new one, and `taken` to forget one. Each link is kept by native code until the app takes it, so a link shared while the app was closed is not lost. Everywhere else it is `Unavailable` with the reason.
