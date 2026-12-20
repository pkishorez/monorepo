---
'@kestack/web-platform': patch
---

`nativePlugin(name)` gives the shell's own half of a plugin, or none; it replaces `plugin()` and `hasNativeVersion`. `AppUpdate` is a union, `Available` with its methods or `Unavailable` with a `reason`. `Updates` no longer asks the store: an app asks `AppUpdate` and `Updates` in its own order, and compares `servedManifest`'s plugins with `pluginsFit`. `Checked` and `UpdateStatus` drop `StoreUpdate` and `NeedsNewerApp`.
