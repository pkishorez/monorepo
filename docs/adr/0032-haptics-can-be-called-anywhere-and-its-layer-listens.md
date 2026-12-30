# Haptics can be called anywhere, and its Layer listens

Status: accepted. Replaces, for Haptics only,
[ADR 0030](0030-a-plugin-service-is-its-support-union.md).

ADR 0030 made a plugin's Service its support union, so that a method exists
only where it works. For Haptics that cost more than it gave: every caller
checked `Available`, and every one did nothing when it was not. A haptic
nobody feels is not a failure. Each app also had to listen to web-platform's
moments, look up a haptic for each and read its own switch, in code that was
the same everywhere.

So:

- `play` is always there, and does nothing where nothing can be felt.
  `support` beside it says why, for a page that wants to tell the person.
- The Layer listens to what web-platform's components ask for. Providing it
  is all an app does.
- The off switch is `isOn`, an Effect given to the Layer and asked before
  every haptic. The app owns the switch and where it is kept; the plugin
  never stores it.
- web-platform decides which name a component asks for, and that one touch is
  one haptic. It knows no plugin and no Effect. The plugin decides what a name
  feels like.

A plugin whose method does something the person waits for, such as AppUpdate,
stays its support union: there, doing nothing in silence would be wrong.
