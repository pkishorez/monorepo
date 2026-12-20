# Story

```
src/
  contract/   the native plugin's three calls: info, check, openStore
  service/    AppUpdate over that plugin, or unavailable where there is none
  desktop/    the desktop half, in Electron's main process
ios/          the bundle, StoreKit, and the App Store's lookup
android/      PackageInfo, the installer, and Google Play's In-App Updates
```

The service is a thin shape over the native plugin. The plugins the app carries are never read by this
package's own code: the platform builds write them into the app.
