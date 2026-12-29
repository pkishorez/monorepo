---
'@kestack/plugin-web-update': patch
---

**Minor**

- A new plugin: `WebUpdate`, the app's website kept up to date, with `WebUpdate.layer`. In a browser it reports on the service worker. In the iOS, Android and desktop apps it checks the site at launch, downloads a newer version and checks every file, and opens it on the next launch or with `switchToNew`.
- It refuses a version whose plugins do not fit the app's: `NeedsNewerApp`.
- Switching to a new version reloads the page the app is on.
