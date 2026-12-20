# A native app updates its own copy of the website

Status: accepted. Refines
[ADR 0029](0029-one-manifest-and-one-updates-service-on-every-platform.md):
on the web, updates work as it says; in a native app, as this one says.
Makes [ADR 0027](0027-a-native-app-carries-its-own-bundle.md) real.

The iOS, Android and desktop apps no longer load the live site. Each
carries the website it was built with, and keeps it up to date itself.

## What the app carries

- `kestack-mobile sync` and `kestack-desktop build` copy the built website
  into the app: the files `/__manifest.json` lists, the manifest, and its
  `entry` again as `index.html`.
- The app serves it at its own address: `capacitor://kestack-page.invalid`
  on iOS, `https://kestack-page.invalid` on Android, `app://<id>/` on the
  desktop. No service worker is registered in a native app.
- The address the site is served from on the web is written into the app:
  updates come from there.

## How it updates

One service, `WebUpdate` from `@kestack/plugin-web-update`, the same
`current`, `check`, `switchToNew` and `status` on every platform.
`WebUpdate.layer` picks the service worker in a browser, and the app's own
half in a native app.

- The app checks at launch, and when asked. A newer version downloads by
  itself, each file checked against its size and sha256.
- A downloaded version opens at the next launch, or at once with
  `switchToNew`, which reloads the page.
- The app keeps one downloaded version beside the one it was built with.
  There is no rollback: a version that breaks is fixed by the next one.
- The app refuses a version whose plugins do not fit its own, and says
  `NeedsNewerApp`: it waits for an update from the store.
- An update from the store drops the downloaded version: the new app
  starts from the website it carries.

## Why

A native app that loads the live site is blank without a network on its
first launch, and needs App-Bound Domains on iOS to run a service worker.
Carrying the website makes it open at once, offline, from the first
launch, and keeps the website it runs one the app's plugins fit.
