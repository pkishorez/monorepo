# A plugin's Service is its support union

Status: accepted. Refines
[ADR 0020](0020-a-capability-says-what-it-can-do-here-as-its-own-tagged-union.md).
Replaced for Haptics by
[ADR 0032](0032-haptics-can-be-called-anywhere-and-its-layer-listens.md).

ADR 0020 gave every Service a `support` union beside its methods. A plugin
whose every method works only in some places, such as Haptics or
AppUpdate, then had two things to keep in step: methods that existed
everywhere, and a flag, `available`, saying whether they did anything.
Its code asked the same question again before each call:
`hasNativeVersion`, does the shell around the page carry this plugin.

So such a Service is the union itself:

- `yield* Haptics` is `Available`, with `play`, or `Unavailable`, with a
  `reason` of its own (`AppLacksPlugin`, `IphoneBrowser`, …). A method
  exists only where it works.
- A Service with methods that work everywhere keeps them, beside its
  `support` union, as ADR 0020 says.
- `nativePlugin(name)` gives the shell's own half of a plugin, or none.
  It replaces `plugin()` and `hasNativeVersion`: none is the one answer
  the Service builds its union from.

Changing a plugin's Service this way breaks what a website relies on, so
the plugin's major version goes up.
