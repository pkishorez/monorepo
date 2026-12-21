---
'@kestack/plugin-app-update': patch
---

A new plugin: the native app around the page, as `appUpdateLayer` for `AppUpdate`. It says the app's version, build, channel (`Store`, `Testing` or `Development`) and the plugins it was built with; checks the App Store or Google Play for a newer app; and opens the app's store page.

2.0.0: `appUpdateLayer` gives `Available` with `info`, `check` and `openStore`, or `Unavailable` with a `reason`, `Browser` or `AppLacksPlugin`.

`AppUpdate` is declared here, with its Layer as `AppUpdate.layer` in place of `appUpdateLayer`; `pluginsFit` is gone. The native plugin is unchanged.
