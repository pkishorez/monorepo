# platform/plugins

The Shell Plugins more than one app uses. A Shell Plugin is an Effect
service that works everywhere and that a Shell can do better. How plugins
and Shells fit is in [docs/plugins.md](../../docs/plugins.md). Read it before
you change anything here.

## What belongs here

A Shell Plugin that two or more apps use. A plugin only one app uses lives
in that app's own `plugins/` folder, and may run on one platform only. When
a second app needs it, it moves here as it is.

## Rules

- A plugin is one Effect service, and the platform picks its code. See
  [ADR 0018](../../docs/adr/0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md).
- A plugin says what it can do on this platform as its own tagged union.
  See [ADR 0020](../../docs/adr/0020-a-capability-says-what-it-can-do-here-as-its-own-tagged-union.md).
- Every plugin has the same folder shape, given in
  [docs/plugins.md](../../docs/plugins.md). A new plugin copies it.
- A plugin may use another plugin, as `background-download` uses
  `live-status`.
- The apps' Xcode projects point at a plugin's `ios/` folder by a relative
  path. When a plugin moves, update
  `apps/*/ios/App/App.xcodeproj/project.pbxproj`.
