---
name: workbench
description: How to run any app in this monorepo and use it as a person would, through DevTools' Workbench and its MCP tools. Use whenever an app has to run, be looked at, clicked through, screenshotted, debugged or checked after a change, such as Connect or Auth, and before saying that a change to an app works.
---

# Workbench

DevTools runs every app the repo's [workbench.ts](../../../workbench.ts)
describes, and opens browsers on them. You do all of it with the `devtools`
MCP tools, and the user watches in DevTools. Never start one of those apps, or
a browser on it, any other way: the user would not see it, and it would miss
its address and env.

Three places say the rest. Never guess it.

| Question                                | Where                                 |
| --------------------------------------- | ------------------------------------- |
| Which apps are there, what each needs   | `workbench_apps`                      |
| How to try this app, and what is normal | "Try it" in the app's own `AGENTS.md` |
| What a tool takes                       | the tool's own description            |

## Before anything

DevTools must be running: one for the whole computer, at
`http://127.0.0.1:14400`.

- **Nothing answers there?** Start it from the worktree, so that it outlives your
  command: `nohup pnpm -F @kestack/devtools dev > /dev/null 2>&1 &`.
- **It answers, but you have no `workbench_*` tools?** You connected before it
  ran. Ask the user to reconnect the `devtools` MCP server (`/mcp` in Claude
  Code). Do not go around it.
- **Never stop or restart it** unless the user asks or you changed DevTools
  itself: every app and browser it runs ends with it.

**An app that is not in `workbench.ts`**
is run by its `package.json` scripts, as [docs/scripts.md](../../../docs/scripts.md)
says.

## The routine

1. **Look.** `workbench_apps` with this worktree's folder. Note what already
   runs: that is the user's.
2. **Start what is missing**: the app, and each app it needs, as nothing starts
   those for you. Use the fake way where there is one. If one fails, read
   `workbench_log`.
3. **Open a browser of your own** with `workbench_browser_open`, or an iPhone's
   with `kind: "Safari"`, and sign in as the test person "Try it" names. It may
   still be signed in from last time.
4. **See it before you change it**, so you know what your change did.
5. **Change the code, then `workbench_start` that app again.** It builds what
   changed and runs it, so nothing changes until then. `rebuild` builds even when
   no code changed. Open browsers reload by themselves. A
   change in a package that several apps use needs each of them started again.
6. **Use it as a person would**, then check with all three:
   - the screen: `workbench_browser_run`, then a screenshot for how it looks;
   - the app's state: `kabuki_look` with the browser's name, or a program's, as
     `workbench_apps` lists it;
   - what went wrong: `workbench_browser_log`, and `workbench_log` of each app
     involved.
7. **Tidy up.** Close your browser and delete the Instances you added. Leave
   running what ran before.
8. **Say what you did and saw**, with the screenshot's path. If you could not
   check something, say that.

## Flows

An app that runs the `fake` way needs no other app and no sign-in, so it is the
quickest way to see one app's screens. Its Flows are what a person does there,
from opening it: each is a test at Instant, and something to watch at a speed.

1. `workbench_start` the app the `fake` way, and open your browser on it: the
   page itself plays them.
2. `kabuki_flows` with the browser's name lists them in their groups, and
   `kabuki_play_flow` plays one, a group, or without an `id` all of them.
3. **To put a flow of your own together**, give `kabuki_flows` a `story`, `[]` at first.
   It says what may come next. Add the id you pick and ask again, then give the
   `story` to `kabuki_play_flow`, at Instant or at a speed. Take a screenshot of
   where it ends.

4. **To show the user a video**, `workbench_record` records one flow, or a `story` of
   your own when no flow shows it. Give the user the file. Silent unless they ask.

The user has the same in DevTools' button on the page.

- Play the ones of each Actor you changed, at phone size and at desktop size.
- `pnpm test` in the app plays all of them in Chrome, so a green test needs no
  second play by hand. `vitest -t "<group>"` plays one group.

## Scenarios

A Scenario walks through the real apps by itself, on the ones that run in this
worktree. `workbench_scenarios` lists them by group and Section, and how each last
went, with its pictures. `workbench_scenario_play` plays some by their names, a
Section such as `connect/updates`, or a whole group.
A group takes a minute or two after a change, and less when nothing changed.

- Play the ones your change touches before you say it works, and all of them
  before a push.
- It starts again each app they use whose code changed. The user may be using one,
  so say so first.
- What they start goes when they end, also when one fails. Its steps, pictures and
  log say why; to look closer, play that one with `keepOpen`, then stop and delete
  what it left yourself.
- They never stop or delete what the user started.
- While they use an app or a browser, stopping, restarting or deleting it is refused.
  Wait for them to end, or `workbench_scenario_stop` when they are yours.
- Never change a Scenario to make it pass, unless what a person should see has
  changed.

## On the page

- `return await page.locator("body").ariaSnapshot()` is the quickest look: every
  button and text by the name to click it by. It also holds what another tab or
  page hides, so only a screenshot proves that something shows.
- Await every step, and wait for what should appear, never for a time.
- When the change is one a person sees, look at it in two browsers: Chrome, and
  Safari for the phone. A Chrome shows only the size of one, with `phone: true`.
- A click tests what a person does. `kabuki_send` is only for what no button
  does.

## Never without the user

- Stop, start again or delete an Instance they are using, other than the app
  you were asked to change. Never delete one you did not add.
- Use their browser, or sign in as someone else in it.
- `take_over` an address another worktree holds.
- Ask for a secret. An app that needs one says so: the user types it in
  DevTools.
- Sign in with a real account. Give the user the link instead.

## When an app is added

Describe it in `workbench.ts`, and give its `AGENTS.md` a "Try it": what to
start, who to sign in as, the shortest way to see it work, and what looks wrong
but is normal. Write only what you have done yourself. Never put an app's steps
in this file.
