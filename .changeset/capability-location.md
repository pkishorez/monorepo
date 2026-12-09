---
'@kestack/capability-location': patch
---

A new package: where the device is, as an Effect service. `Location.support` is `Ready` (a position now, or a stream of them), `NeedsPermission` (with `request`), `Denied`, or `Unavailable` with the reason. It uses the Geolocation API on the web and `@capacitor/geolocation` in the iOS and Android apps.
