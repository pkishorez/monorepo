---
'@kestack/devtools-kabuki': patch
---

**Breaking**

- **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`, and `@kestack/use-gesture`, a new peer.
- **Breaking:** the drawer is now the Overlay. `KabukiDevtools` has no button unless given `button: true`: `Ctrl /`, or the keys given as `shortcut`, open it on a desktop as a column on the right, and a three-finger swipe up from the bottom opens it on a phone.
- **Breaking:** `./devtools` exports `Inspector`, `InspectorView` and `InspectorTab` in place of `Devtools`, `DevtoolsView`, `DEVTOOLS_BUTTON`, `Shown`, `Page` and `Kept`. `remote` is `remoteKabukiSessionLayer`, `recorderOf` is `startRecorder`, and `askingFor` is gone.
- **Breaking:** Stories are now Scenes, as in Kabuki: the MCP tool `kabuki_stories` is `kabuki_scenes`, `KabukiSession.stories` is `scenes`, `StoryRefused` is `SceneRefused`, and `ListedStory` is `ListedScene`.
- **Breaking:** `kabukiRoutes` no longer builds its own Sessions: provide `kabukiSessionsLayer` once.
- **Breaking:** DevTools takes only a page on this computer, a page from `pageOrigins`, or one with the `token`. Any other is refused with 403. It also refuses a page built with an older or newer protocol, so update this package in the app and DevTools together.
- **Breaking:** DevTools no longer renames a page whose name is taken. The page is told `Taken`, does not connect, and may take the name over or use a new one.
- **Breaking:** a production build dials DevTools, and loads and shows the Overlay, only when the page is opened with `?devtools=<token>`.

**Minor**

- The Inspector has four tabs: Actors, Scenes, World and Console. A row of Actors opens its Actor in full, **Pick** opens the innermost Actor under the next tap on the page, and Console runs JavaScript in the page.
- A program with no page, such as a server or a CLI, connects its Runtime to DevTools with `connectRuntime(runtime, { name })`, from the new `@kestack/devtools-kabuki/program`. It does nothing unless DevTools' Workbench started it.
- DevTools can take your own production pages: `connect` and `kabukiRoutes` take a `token`, and `evaluate: false` refuses to run code in the page.
- The Overlay says what DevTools sees of the page, and where it dials. **Change URL** points it elsewhere, and **Retry** dials at once.
- `makeLink()` makes the page's line to DevTools as a value: give it to both `connect({ link })` and `<KabukiDevtools link={link}>`.
- The MCP tools gain `js_eval` and `kabuki_instance`. `KabukiSession` has `evaluate`, `pick`, `takeOver`, `rename`, `retry` and `dialAt`, and a `kind`, `Page` or `Program`.
- DevTools shows how each Scene went, with the reason under one that failed. `actions` gives each Message the `states` that take it.

**Patch**

- A Session whose line drops is Reconnecting for 30 seconds, then Gone. A call waits up to 10 seconds for it, and a stream follows it to its new line. A page that reloads gets its name back at once.
- Code run in the page that has not settled in 10 seconds answers that it timed out.
- Nothing is recorded until the page dials DevTools or DevTools first reads the app.
- The Inspector's selected tab and the Scene you are at are marked in ink, where they had the theme's color.
