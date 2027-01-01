---
'@kestack/devtools': patch
---

**Breaking**

- **Breaking:** DevTools needs Node 24 or later.
- **Breaking:** Fake Apps, their builds and their pictures are gone, with `/fake-apps`, `/fakes/<id>/` and `/tabs/<name>`, which is now `/kabuki-apps/<name>`. Describe your apps in a `workbench.ts` instead, with `@kestack/workbench`.
- **Breaking:** the `devtools kabuki` command is gone. `devtools` starts the server, and `devtools scenarios` plays Scenarios.
- **Breaking:** the MCP tools `kabuki_start_fake_app`, `kabuki_stop_fake_app`, `kabuki_get_fake_apps`, `kabuki_get_fake_app_stories` and `kabuki_take_shots` are gone, and so are `kabuki_stories`, `kabuki_play` and `kabuki_render`: use `flows_list`, `flows_test` and `flows_build`.
- **Breaking:** only pages on this computer may connect. Allow others with `--origin`, or with a `--token` they dial with. An app must use the `@kestack/devtools-kabuki` of the same release.

**Minor**

- The Workbench runs a project's real apps: add a project by its folder, then start and stop one app, a group or a whole worktree, and see why one failed and what it printed. An app is built only when its code changed. Agents do the same over MCP, with the `workbench_*` tools, and never see a secret.
- A running web app has browsers: DevTools opens as many as asked, Chrome of a computer or Safari of an iPhone, without a window, each with its own sign-in, and shows the page live to click and type in, in a window or an iPhone, or full screen. Agents use them over MCP. On a Mac only, for now.
- Scenarios are walkthroughs of the real apps, played from DevTools, from a terminal with `devtools scenarios`, or over MCP, with a picture after each step, in the window or the iPhone it was taken in. What they start stops as soon as none needs it, and goes with its data; **Play and keep open** leaves it. What you start is never stopped, and what a Scenario uses can't be stopped until it ends: DevTools says so at once. Each app and browser says whether you or a test started it. The Tests page tells them as a story, in parts, each with what it proves and how long it took.
- Scenarios play several at a time. They share one Chrome and what they do first, and apps build at the same time, each only when its code changed.
- The Tests page of the Workbench leads to each app open on its fakes, to play its Flows at once, or at the speed you pick.
- The Sidebar lists every Kabuki app that is connected, web pages and programs alike, each with a dot for Connected or Reconnecting. Its page has the app's Flows, and waits for an app that is gone. Its Actors, Fakes and History are for agents, with the `kabuki_*` tools.
- DevTools can be reached from your own production pages: `--token` guards every dial, `--host` names a tunnel it is reached at, and `--no-evaluate` refuses to run code in a page.
- `flows_build` shows you the Flows a change touched: an agent flags them, DevTools builds the app on its fakes and answers a link for this Mac and one for a phone on the same Wi-Fi, over https. It keeps serving each build until its worktree is deleted. `flows_list` lists an app's Flows, and `flows_test` plays them on a phone and a desktop, with nothing running.
- The `flows_*` tools list, test, flag and build component states with the Flows.
- `flows_record` makes videos of Flows: what a person does in the app, with a cursor, a title before each step and nothing else of DevTools, for a phone or a desktop, with sounds when asked. It begins once the app is ready. It needs `ffmpeg`.
- `devtools_tunnel` puts all of DevTools behind one public link with a key, only when asked, and closes it two hours after a page was last opened through it. MCP is never reached through it. It needs `cloudflared`.
- The MCP tools gain `js_eval` and `kabuki_instance`.
