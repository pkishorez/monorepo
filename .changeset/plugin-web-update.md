---
'@kestack/plugin-web-update': patch
---

A new plugin, at 1.0.0: `WebUpdate`, the app's website kept up to date, with `WebUpdate.layer`. In a browser it reports on the service worker. In the iOS, Android and desktop apps it checks the site at launch, downloads a newer version and checks every file, opens it on the next launch or with `switchToNew`, keeps one downloaded version, and refuses one whose plugins do not fit the app's: `NeedsNewerApp`.

Switching to a new version on iOS and Android reloads the page the app is on, as the web and desktop already did, in place of opening the app's first page.
