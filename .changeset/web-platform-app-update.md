---
'@kestack/web-platform': patch
---

Updates fit a website to the native app it runs in. `/__manifest.json` names the version of each native plugin the website uses, under `plugins`, in place of `mobile` and `desktop`. A new door, `@kestack/web-platform/app-update`, declares `AppUpdate` (the app's `info`, `check` against its store, `openStore`) and `pluginsFit`. Given `AppUpdate`, `Updates.check` asks the store first and answers `StoreUpdate`, then downloads a newer website only when the app's plugins fit it, else answers `NeedsNewerApp`; `status` shows both. `pluginPackages` reports each plugin's `version`, and `nativePluginVersions` lists them. `minBuild`, `NativeNeeds`, `ShellUpdate`, `installedBuild` and `shellBehind` are gone.
