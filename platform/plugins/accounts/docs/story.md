# Story

```
src/
  contract/   the native plugin's two calls: app and open
  service/    Accounts.layer: browser() on the web, device() with the window in an app
  desktop/    the desktop half, in Electron's main process
ios/          ASWebAuthenticationSession and the bundle's id, name and version
android/      a Custom Tab, and the package's id, label and version
```

The accounts machinery is the auth toolkit's. This package only chooses
which of its two clients runs, keeps the accounts in IndexedDB, and turns
the native window into the toolkit's `SignInSheet`. The native code opens a
window and says which app it is; it never sees a token.
