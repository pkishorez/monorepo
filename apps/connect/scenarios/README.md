# @kestack/connect-scenarios

Walkthroughs of the real Connect, played by DevTools' Workbench

## Big picture

Each Scenario uses Connect as a person does: the built apps, a real Launcher, a
real browser, real files and downloads. Each signs in as a person of its own with
a Computer of its own, on the apps that run in your worktree, so they all play at
the same time and touch nothing of yours.

What goes wrong, and moments that are hard to cause, are Scenes and Moves of the one
app they happen in, and the rules behind them are unit tests. Which test goes where
is in [AGENTS.md](../AGENTS.md#tests).

They are being written again, one part of Connect after another. These are the ones
for **Cloud**, the page Connect opens in:

| Scenario                 | What it proves                                                                                        | Size          |
| ------------------------ | ----------------------------------------------------------------------------------------------------- | ------------- |
| **First visit**          | From signed out, through Google, to a first Computer; then Connect opens by itself, and reaches it.   | Laptop, phone |
| **Come back**            | A reload, a new visit and one with no network all open at once: no sign-in, nothing downloaded again. | Laptop, phone |
| **Follow a link**        | A link opened signed out is where you are once signed in.                                             | Both          |
| **Two accounts**         | Switching loses nothing. Signing out takes that account's data, and only that, off the device.        | Laptop        |
| **Signed out elsewhere** | Signed out in another tab, or from another device: this page follows, and nothing stays on it.        | Both          |
| **A new version**        | A new page waits for the next visit. A broken one is never used.                                      | Laptop        |
| **Connect won't open**   | Its saved file is gone: it is fetched again. It is damaged: **Reset Connect** brings it back.         | Laptop        |

The ones before are in Git, to read for ideas:
`git show 030e31725:apps/connect/scenarios/src/index.ts`.

They do not cover:

- **A real iPhone.** The phone here is Safari's engine at an iPhone's size: its
  keyboard, its bars and how a gesture feels are tried by hand.
- **The real Google.** They use the fake one. Sign in once on staging before a
  production release.
- **An update of Connect or an App**, which needs an older release to start from.
  CI's `upgrade` job plays that.
- **The phone app.** The phone here is a browser.
- The Cloudflare tunnel that reaches a Computer from outside, or the real bucket:
  they run on one Mac, where portless gives each Computer its `https` address.

## Usage

### Play them

In DevTools: **Workbench**, this worktree, **Tests** under `connect`. Or, with
DevTools running:

```sh
pnpm -F @kestack/connect-scenarios play connect              # every one
pnpm -F @kestack/connect-scenarios play connect/<section>    # one section
pnpm -F @kestack/connect-scenarios play <name>               # one, by its name
```

- An agent plays them with `workbench_scenario_play`.
- One that fails leaves its browsers and its Computers open to look at, until it
  plays again.
- What you have not committed is played too.
- The pictures and the log are in `.workbench/scenarios/<name>/`.

### Write one

A file in its section's folder whose default export is a `scenario`, named in
[src/index.ts](src/index.ts). What it can do is in
[@kestack/workbench](../../../devtools/workbench/README.md#write-a-scenario).

- What two of them do goes in `src/shared/`, one file for each thing it speaks of:
  a person, a device, a Computer, Connect, what is kept, the website's versions.
- One that must hold on a phone too is a function of its `Device`, listed once for
  each.
- A step is one thing a person does and what they then see. Its name is what
  the picture shows.
- It also checks what the screen cannot show: files on the Computer, what was
  downloaded, how often something started.
- It signs in as a `newPerson`, since others play at the same time, and as a person
  would: through the button.
- What a page shows may be its own kept copy. To prove something is on the
  Computer, open a second browser.
- Name its browsers by what they stand for, such as `Laptop` and `Phone`. The
  pictures say it.
- The Laptop is Chrome, and the Phone is Safari.
- `run.browser` stands in for a real one, with a debugger attached. With that, Chrome
  now and then holds back a waiting Service Worker until the page loads again,
  which it does not do otherwise. So one that waits for a new version reloads until it is there.
- `connect/ui-to-update` is a second copy of the Cloud UI, for one about a new
  version. Its build makes [three versions](src/shared/website/build.ts), and
  `publish` puts one online. The one you use stays as it is.
- Before it counts, break the code on purpose and see it fail.
