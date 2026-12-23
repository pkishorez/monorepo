---
'@kestack/connect-app-todos': patch
'@kestack/connect-cloud-server': patch
'@kestack/connect-cloud-ui': patch
'@kestack/connect-contracts': patch
'@kestack/connect-sdk': patch
'@kestack/connect-server': patch
---

**Breaking:** an App's UI reaches its server on every Computer, through `appServer`; the single connection and `keepSubscribed` are gone from the SDK. `cloud-ui/for-app-ui` answers `Computers` in place of `AppServer`.

An App shows all your Computers together, or the one you pick at its top left. Connect keeps the App, its rows and the files you ask for on the device, so it opens and works with no network. An App may fill the screen, and Connect's tabs hide for as long as it does.

An App's server can serve files from its data folder, in ranges, to its own UI. `@kestack/connect-sdk/fake` runs an App on two Computers in the page, for its tests and Scenes.

`UpdateApp` moves one App to its latest version. On your own machine, each build of an App that differs from the last is a version of its own.
