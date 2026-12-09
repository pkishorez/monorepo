---
'@kestack/web-platform': patch
---

`hasNativeVersion(name)` says whether the shell the page runs in has a native version of a plugin: the desktop shell's plugins, or a Capacitor plugin installed in the iOS or Android app. A capability uses it to tell "the app lacks the plugin" from "this platform cannot".
