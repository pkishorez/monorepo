# @kestack/connect-scenarios

Walkthroughs of the real Connect, played by DevTools' Workbench

## Big picture

Each Scenario uses Connect as a person does: the built apps, a real Launcher, a
real browser, real files and downloads. They play at the same time on the apps of
your worktree, as people made up for that play. What they start goes when they end,
and they touch nothing of yours.

What goes wrong, and moments that are hard to cause, are Flows of the one
app they happen in, and the rules behind them are unit tests. Which test goes where
is in [AGENTS.md](../AGENTS.md#tests).

They are being written again, one part of Connect after another. These are the ones
for the page Connect opens in, told as six stories. Each is a Section, and a folder
in `src/`:

| Story                        | Scenario                                  | What it proves                                                                                                  | Size          |
| ---------------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------- |
| **Getting in**               | `first-visit`, `first-visit-on-a-phone`   | From signed out, through Google, to a first Computer; then Connect opens by itself, and reaches it.             | Laptop, phone |
|                              | `follow-a-link`                           | A link opened signed out is where you are once signed in.                                                       | Both          |
| **Coming back**              | `come-back`, `come-back-on-a-phone`       | A reload, a new visit and one with no network all open at once: no sign-in, nothing downloaded again.           | Laptop, phone |
| **Your Computer**            | `add-an-app`                              | An App added runs there, opens, survives a reload, and leaves when removed.                                     | Laptop        |
|                              | `make-an-app`                             | An App written on the Computer is added, built, changed and removed. A mistake leaves the last good one in use. | Laptop        |
| **The Assistant**            | `attach-files`, `attach-files-on-a-phone` | Files reach the Computer unchanged, also when Connect restarts halfway. A removed one is gone from it.          | Laptop, phone |
| **Accounts and signing out** | `two-accounts`                            | Switching loses nothing. Signing out takes that account's data, and only that, off the device.                  | Laptop        |
|                              | `signed-out-elsewhere`                    | Signed out in another tab, or from another device: this page follows, and nothing stays on it.                  | Both          |
| **Updates and repairs**      | `new-version`                             | A new page waits for the next visit. A broken one is never used.                                                | Laptop        |
|                              | `rescue`                                  | A broken version is stuck on both devices. The fix, with a higher `reset`, clears them once and opens.          | Both          |
|                              | `damaged-file`                            | The device's copy of Connect is lost: it is fetched again. It is damaged: **Reset Connect** brings it back.     | Laptop        |

The ones before are in Git, to read for ideas:
`git show 030e31725:apps/connect/scenarios/src/index.ts`.

They do not cover:

- **A real iPhone.** The phone here is Safari's engine at an iPhone's size: its
  keyboard, its bars and how a gesture feels are tried by hand.
- **A real agent.** What the Assistant does with an App is a Flow, and the tools it
  has are tests of the Connect server.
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
- To look at one that fails, play it with `--keep-open`: its apps, browsers and
  Computers stay, for you to stop and delete.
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
- One that needs a person with a Computer is after `withAComputer`, which is played
  once for all of them. `signedIn` then opens a device signed in as that person. One
  that signs that person out everywhere is `isAlone`.
- A step is one thing a person does and what they then see. Its name is what
  the picture shows.
- It also checks what the screen cannot show: files on the Computer, what was
  downloaded, how often something started.
- Someone it needs besides is a `newPerson`, since others play at the same time, and
  signs in as a person would: through the button.
- What a page shows may be its own kept copy. To prove something is on the
  Computer, open a second browser.
- Name its browsers by what they stand for, such as `Laptop` and `Phone`. The
  pictures say it.
- The Laptop is Chrome, and the Phone is Safari.
- `run.browser` stands in for a real one, with a debugger attached. With that, Chrome
  now and then holds back a waiting Service Worker until the page loads again,
  which it does not do otherwise. So one that waits for a new version reloads until it is there.
- One about versions of the Cloud UI has a website of its own, such as
  `connect/ui-to-update` and `connect/ui-to-rescue`. Each lists its versions in
  [websites.ts](src/shared/website/websites.ts), all built from the real Cloud UI,
  and `publish` puts one online. A broken one is the same build with a script that
  stops at its first line. The website you use stays as it is.
- Before it counts, break the code on purpose and see it fail.
