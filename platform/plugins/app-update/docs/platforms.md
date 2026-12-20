# Platforms

| Where       | `channel`                                                                                 | `check`                                                | `openStore`                   |
| ----------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------- |
| iOS app     | StoreKit's `AppTransaction`: App Store `Store`, TestFlight `Testing`, Xcode `Development` | The App Store's public lookup, by bundle id and region | The app's App Store page      |
| Android app | `Store` when Google Play installed it; `Development` for a debug or sideloaded build      | Google Play's In-App Updates; its version is the build | The app's Google Play page    |
| Desktop app | `Store` when packaged; `Development` when run by `kestack-desktop dev`                    | `NotFromStore`: there is no release feed yet           | `defineDesktop`'s `updateUrl` |
| Browser     | `Unavailable`, `Browser`: no methods                                                      | —                                                      | —                             |

Every build that is not `Store` answers `check` with `NotFromStore`, so a
development or test build never asks for an update.

The plugins an app carries are written by `kestack-mobile sync` into
`capacitor.config.json` under `plugins.Kestack.plugins`, which the iOS and
Android halves read, and by `kestack-desktop` into the desktop app's main
script, which hands them to its desktop half.
