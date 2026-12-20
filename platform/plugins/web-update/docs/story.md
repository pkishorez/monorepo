# Story

```
src/
  contract/   the native plugin's calls: current, check, switchToNew, status
  service/    WebUpdate: over the service worker, over the native plugin, or unavailable
  desktop/    the desktop half, in Electron's main process
ios/          the Swift half: download, verify, and Capacitor's server path
android/      the Java half: the same, in Java
```

`WebUpdate.layer` asks where the page runs. In a browser it reports on the
service worker; in a native app it asks the native half, which does the
work, and only reports. The three native halves do the same thing in three
languages: read the site's manifest, refuse it when the plugins do not fit,
download every file into a folder of its own, check each one, and keep that
folder as the one the app opens.
