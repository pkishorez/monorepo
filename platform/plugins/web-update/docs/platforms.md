# Platforms

| Where       | Where the website is                                      | What updates it                      | Where a downloaded version is kept                |
| ----------- | --------------------------------------------------------- | ------------------------------------ | ------------------------------------------------- |
| Browser     | The site                                                  | The service worker                   | Its caches                                        |
| iOS app     | `capacitor://kestack-page.invalid`, from the app's bundle | The Swift half, checking at launch   | `Library/NoCloud/ionic_built_snapshots/<version>` |
| Android app | `https://kestack-page.invalid`, from the app's assets     | The Java half, checking at launch    | `files/web-update/<version>`                      |
| Desktop app | `app://<id>/`, from the app's resources                   | The desktop half, checking at launch | The plugin's data folder, `<version>`             |

On iOS and Android a downloaded version becomes Capacitor's server path,
which Capacitor keeps between launches and forgets after an update from the
store. On the desktop, the half keeps `current.json`, with the build it was
downloaded for, and asks the shell to serve the folder.

The site the apps update from is written by `kestack-mobile sync` into
`capacitor.config.json` as `plugins.Kestack.url`, and by `kestack-desktop`
into the desktop app's main script. The plugins an app carries are under
`plugins.Kestack.plugins`; a version fits when, for each plugin both name,
the majors match and the app's minor is at least the website's.
