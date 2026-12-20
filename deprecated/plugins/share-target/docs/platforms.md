# Share target on each platform

| Platform       | `support`                       | How a link arrives                                             |
| -------------- | ------------------------------- | -------------------------------------------------------------- |
| iOS app        | `Receives`, `ShareExtension`    | A share extension saves it in an App Group, then opens the app |
| Android app    | `Receives`, `SendIntent`        | `ACTION_SEND` with `text/plain` on the main activity           |
| Browser, PWA   | `Unavailable`, `Browser`        | none                                                           |
| Desktop app    | `Unavailable`, `DesktopApp`     | none                                                           |
| App without it | `Unavailable`, `AppLacksPlugin` | none                                                           |

In both apps the native code gives each share an id when it arrives and keeps
its text until the app calls `taken`. Calling `taken` with an unknown id is not
an error.

Other apps share a link alone, or words with a link in them. The first web link
is taken, without the punctuation that ends its sentence.

## iOS

- A share extension is a target of its own. Add it once:

  ```sh
  ruby node_modules/@kestack/plugin-share-target/scripts/add-share-extension.rb \
    ios/App/App.xcodeproj ConnectShare group.app.kishore.connect app.kishore.connect
  ```

  It writes `App.entitlements` and `<Name>.entitlements` with the App Group,
  sets `SHARE_TARGET_APP_GROUP` and `SHARE_TARGET_SCHEME`, and embeds the
  extension. Its code stays in this package's `ios/Extension`.

- The app's `Info.plist` names the group as `KestackShareTargetAppGroup`
  (`$(SHARE_TARGET_APP_GROUP)`) and registers the scheme in
  `CFBundleURLTypes`.
- The extension shows no form. It saves first, then opens
  `<scheme>://shared` through the responder chain, since an extension has no
  `UIApplication.shared`. iOS may refuse that open; the link then waits and
  the app reads it the next time it becomes active.
- Automatic signing registers the App Group for both bundle ids.

## Android

The app's main activity, `singleTask`, lists:

```xml
<intent-filter>
  <action android:name="android.intent.action.SEND" />
  <category android:name="android.intent.category.DEFAULT" />
  <data android:mimeType="text/plain" />
</intent-filter>
```

The plugin reads the intent the activity was started with and each new one,
and keeps the text in the app's preferences until it is taken.
