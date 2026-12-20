# Platforms

What `Accounts.layer` does on each platform, the setup the app needs, and
where it stops. In the apps the native plugin answers two calls: `app`,
which app this is (its id is the link sign-in comes back on, its name and
version name the device on the account page), and `open`, the sign-in
window.

## Where accounts are kept

In the apps the accounts and their tokens are one record in IndexedDB, in
the app's own page. That page is the app's own site, so WebKit keeps its
storage across restarts, reboots and updates for as long as the app is
used; only a phone short of space, or 30 days of use without a tap, would
clear it. A lost record only means signing in again. The token is readable
by script on the app's page, which runs only code the app shipped. On the
web there is no token: the cookie is hidden from page code, and IndexedDB
only remembers who was signed in, to show at once.

## iOS

- **Window.** `ASWebAuthenticationSession(url:callbackURLScheme:)`, shown
  over the bridge's window. `prefersEphemeralWebBrowserSession` is `false`,
  so the window shares Safari's cookies: a person signed in there is not
  asked again. iOS shows its "wants to use ... to sign in" prompt first.
- **Result.** The session ends when a page navigates to `<scheme>:`. `open`
  resolves with that full URL. Closing the window, or tapping Cancel on the
  prompt, rejects with `Cancelled`. Anything else rejects with `Failed`.
- **One at a time.** A second `open` while a window is showing rejects with
  `Failed`; the first one carries on.
- **Setup.** None. The session catches the scheme itself, so the app does
  not register it in `Info.plist`.

## Android

- **Window.** A Custom Tab (`androidx.browser`), opened in the app's task. It
  uses the default browser when that supports Custom Tabs, and shares its
  cookies.
- **Result.** The redirect to `<scheme>://...` is an intent the app's
  `MainActivity` takes through its intent-filter. Capacitor's activity is
  `singleTask`, so the existing activity comes back with the URL as a new
  intent, and the tab closes. The plugin resolves `open` with that intent's
  data when its scheme matches.
- **Cancel.** Closing the tab brings the activity back without that intent.
  On that resume the plugin waits 500 ms for a late intent, then rejects
  with `Cancelled`.
- **One at a time.** A second `open` while a tab is open rejects with
  `Failed`.
- **Setup.** Add an intent-filter for the scheme to `MainActivity` in
  `android/app/src/main/AndroidManifest.xml`, beside the launcher one:

  ```xml
  <intent-filter>
      <action android:name="android.intent.action.VIEW"/>
      <category android:name="android.intent.category.DEFAULT"/>
      <category android:name="android.intent.category.BROWSABLE"/>
      <data android:scheme="app.kishore.hybrid" android:host="signed-in"/>
  </intent-filter>
  ```

  Keep `android:launchMode="singleTask"`, Capacitor's default. With
  `standard`, the redirect would open a second activity and the waiting
  call would never resolve.

## Desktop

The desktop shell's main process runs `src/desktop`. `open` hands the URL
to the person's default browser with `shell.openExternal`, where Google
accepts the sign-in and the person may be signed in already. The sign-in
ends on a redirect to `<id>://signed-in?...`, the scheme the desktop
shell registers for the app (its `app.config.ts` id): macOS hands it to
the running app (`open-url`), Windows and Linux start the app again with
it, which the running one receives (`second-instance`). `open` succeeds
with that URL and the window comes to the front.

- **One scheme.** The app is registered only for its id, so `open` with
  any other scheme fails with `Failed`.
- **Cancelling.** A browser tab cannot be watched for closing, so an
  unfinished sign-in is `Cancelled` when the next one starts, or after ten
  minutes.
- **Registration.** A packaged app (`kestack-desktop package`) declares
  the scheme in its Info.plist. Run unpackaged, macOS may hand the link to
  another copy of Electron.

## Web and PWA

- No native plugin: the toolkit's `browser()`. Signing in leaves the page
  for the Login Screen and comes back. The web does not fake a window with
  a popup.

## An app built without it

- It stays signed out, and `signIn` fails saying to update the app.

## Limits

- **A custom scheme is not owned.** On Android any app can declare the same
  scheme, and the person may be asked which app opens it, or another app
  may receive the code. So the code alone must be worthless: the server
  binds it to a PKCE verifier the app keeps, and only the app that started
  sign-in can trade it. iOS hands the callback only to the session that
  asked, but the same rule holds.
- **The app process can die.** If Android kills the app while the tab is
  open, the redirect starts it fresh and no call is waiting. The app sees
  the URL as its launch intent and should start sign-in again.
- **No browser.** An Android device with no browser at all rejects with
  `Failed`.
