---
'@kestack/devtools': patch
---

**Breaking**

- **Breaking:** DevTools needs Node 24 or later.
- **Breaking:** Fake Apps, their builds and their pictures are gone, with `/fake-apps`, `/fakes/<id>/` and `/tabs/<name>`, which is now `/kabuki-apps/<name>`. Describe your apps in a `workbench.ts` instead, with `@kestack/workbench`.
- **Breaking:** the `devtools kabuki` command is gone. `devtools` starts the server, and `devtools scenarios` plays Scenarios.
- **Breaking:** the MCP tools `kabuki_start_fake_app`, `kabuki_stop_fake_app`, `kabuki_get_fake_apps`, `kabuki_get_fake_app_stories` and `kabuki_take_shots` are gone, and so are `kabuki_stories`, `kabuki_play` and `kabuki_render`: use `kabuki_flows` and `kabuki_play_flow`.
- **Breaking:** only pages on this computer may connect. Allow others with `--origin`, or with a `--token` they dial with. An app must use the `@kestack/devtools-kabuki` of the same release.

**Minor**

- The Workbench runs a project's real apps: add a project by its folder, then start and stop one app, a group or a whole worktree, and see why one failed and what it printed. An app is built only when its code changed. Agents do the same over MCP, with the `workbench_*` tools, and never see a secret.
- A running web app has browsers: DevTools opens as many as asked, Chrome of a computer or Safari of an iPhone, without a window, each with its own sign-in, and shows the page live to click and type in, in a window or an iPhone, or full screen. Agents use them over MCP. On a Mac only, for now.
- Scenarios are walkthroughs of the real apps, played from DevTools, from a terminal with `devtools scenarios`, or over MCP, with a picture after each step, in the window or the iPhone it was taken in. What they start stops as soon as none needs it, and goes with its data; **Play and keep open** leaves it. What you start is never stopped, and what a Scenario uses can't be stopped until it ends: DevTools says so at once. Each app and browser says whether you or a test started it. The Tests page tells them as a story, in parts, each with what it proves and how long it took.
- Scenarios play several at a time. They share one Chrome and what they do first, and apps build at the same time, each only when its code changed.
- The Tests page of the Workbench leads to each app open on its fakes, to play its Flows at once, or at the speed you pick.
- The Sidebar lists every Kabuki app that is connected, web pages and programs alike, each with a dot for Connected or Reconnecting. Its page is the Kabuki Inspector, and waits for an app that is gone.
- DevTools can be reached from your own production pages: `--token` guards every dial, `--host` names a tunnel it is reached at, and `--no-evaluate` refuses to run code in a page.
- `workbench_record` makes a video of a flow: what a person does in the app, with a cursor and nothing of DevTools, for a phone or a desktop, with sounds when asked. It needs `ffmpeg`.
- The MCP tools gain `js_eval`, `kabuki_instance`, `kabuki_flows` and `kabuki_play_flow`.
