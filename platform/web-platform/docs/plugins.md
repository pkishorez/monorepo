# Plugins

What `@kestack/web-platform/plugins` and `/plugins/node` give a plugin
package. How plugins are built, and why, is
[docs/plugins.md](../../../docs/plugins.md) at the repository's root; this
page holds what the code here cannot show.

## Where the page runs

One build serves every shell. A shell announces itself to the page before
any of the page's scripts run, so the answer is known at once and never
changes while the page lives:

| Shell     | How it is told                                                               |
| --------- | ---------------------------------------------------------------------------- |
| `desktop` | the desktop shell's preload script put `kestackShell` on the window          |
| `ios`     | Capacitor's iOS shell put its handler, `bridge`, on `webkit.messageHandlers` |
| `android` | Capacitor's Android shell put `androidBridge` on the window                  |
| `web`     | none of them: a browser, an installed PWA, or a server                       |

The desktop shell says which OS it runs on. In a browser the page reads
the browser's own report: its client hint where it has one, else its user
agent. iPadOS reports itself as a Mac, so a Mac with a touch screen is
taken for iOS: a real Mac has none. Nothing of Capacitor or Electron is
imported to tell.

## Available, or not

A plugin whose methods work only in some places is itself a tagged union:
`Available`, with its methods, or `Unavailable`, with a `reason` of its
own the page turns into words
([ADR 0030](../../../docs/adr/0030-a-plugin-service-is-its-support-union.md)).
Its methods exist only where they work, so a page never checks a flag
first.

`nativePlugin()` hands the service the shell's own half of a plugin, made
once per name:

- `desktop`: the desktop shell's main process, when the shell runs it.
- `ios` and `android`: Capacitor's native plugin, when the app carries it.
- `web`: none.

None means the service answers `Unavailable`, or does the work itself where
the browser can, as Haptics calls the Vibration API in an Android browser.

## The desktop bridge

`kestackShell` is the only thing of the desktop shell the page can reach.
A plugin's desktop version runs in the shell's main process and implements
the same contract as its Swift and Java versions. The page turns the bridge
into an object of that shape, as Capacitor's `registerPlugin` does on iOS
and Android:

- Every method takes one options object and answers with a Promise. A
  failure rejects with an Error carrying the plugin's `code`.
- `addListener(event, listener)` answers with a handle to `remove()`.
- `removeAllListeners()` removes this page's listeners on the plugin.

The object answers nothing for `then`, so it is never taken for a Promise:
`await plugin` and `Promise.resolve(plugin)` hand it back as it is.

## Unavailable

Each plugin answers `support` with its own tagged union: what this
platform can do with it, a variant per case, and the methods that work only
in some cases carried on those variants. A case where the plugin cannot work
at all is `Unavailable`, the same shape in every plugin: why, as a reason
of the plugin's own. A plugin with nothing to say but whether it works,
such as Haptics, answers `available` instead.

## A plugin's other halves

A plugin package names its other halves in its `package.json`, beside its
doors:

```json
"kestack": { "plugin": { "worker": "./worker", "desktop": "./desktop" } }
```

So an app lists none of them: the PWA's worker starts every `worker` half,
and the desktop shell's main process runs every `desktop` half, as
`cap sync` adds every native half. Only the app's own `dependencies` are
read, as `cap sync` reads them, and each is found as Node would find it
from the app's folder.
