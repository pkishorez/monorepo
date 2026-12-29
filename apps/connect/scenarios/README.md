# @kestack/connect-scenarios

Walkthroughs of the real Connect, played by DevTools' Workbench

## Big picture

Each Scenario uses Connect as a person does: the built apps, a real Launcher, a
real browser, real files and downloads. Each signs in as a person of its own with
a Computer of its own, on the apps that run in your worktree, so they all play at
the same time and touch nothing of yours.

What goes wrong, and moments that are hard to cause, are Scenes of the
[fake world](../world/README.md), which the last Scenario plays. Which test goes
where is in [AGENTS.md](../AGENTS.md#tests).

They read as a story, one section after another. [src/index.ts](src/index.ts) lists
them, and DevTools shows them in the same order.

| Section                                  | Scenario                                                               | What it proves                                                                                                 |
| ---------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **[Getting started](src/starting)**      | [First time](src/starting/first-time.ts)                               | from signed out to a Computer connected                                                                        |
|                                          | [Add an App](src/starting/add-an-app.ts)                               | an App runs, and its files and data are on the Computer                                                        |
| **[Live](src/live)**                     | [Two devices](src/live/two-devices.ts)                                 | what one writes shows on the other within a second                                                             |
|                                          | [Apps everywhere](src/live/apps-everywhere.ts)                         | an App added or removed on one is added or removed on the other                                                |
|                                          | [Two Computers](src/live/two-computers.ts)                             | a second one joins, goes away without harm to the first, and comes back                                        |
| **[Routing](src/routing)**               | [Back and Forward](src/routing/back-and-forward.ts)                    | every place has its address; Back goes up, Forward goes down, a reload stays                                   |
|                                          | [Links](src/routing/links.ts)                                          | a link opens every place on another device, signed out, gone, or with the Computer off                         |
|                                          | [Moving around](src/routing/moving-around.ts)                          | on a phone, tabs remember their place, a card is a link, and Back closes a question first                      |
|                                          | [A video](src/routing/a-video.ts)                                      | a video an App opens itself has an address                                                                     |
| **[Offline, and back](src/offline)**     | [Open again](src/offline/open-again.ts)                                | what was downloaded once is not downloaded again                                                               |
|                                          | [Lose the network](src/offline/lose-the-network.ts)                    | a phone drops off, several times, and catches up by itself                                                     |
|                                          | [The Computer goes away](src/offline/computer-goes-away.ts)            | both devices keep what they show, and are live again when it is back                                           |
|                                          | [Crashes](src/offline/crashes.ts)                                      | the App and then Connect are killed, start again, and lose no todo                                             |
|                                          | [Cloud goes away](src/offline/cloud-goes-away.ts)                      | devices still talk to the Computer, and a change that needs Cloud is undone                                    |
| **[Updates](src/updates)**               | [New version](src/updates/new-version.ts)                              | the Service Worker brings a new page, refuses a broken one, and breaks no open tab                             |
| **[Cleaning up](src/cleaning-up)**       | [Remove an App](src/cleaning-up/remove-an-app.ts)                      | its storage and files leave every device at once                                                               |
|                                          | [Remove a Computer](src/cleaning-up/remove-a-computer.ts)              | only its own rows go                                                                                           |
|                                          | [Two accounts](src/cleaning-up/two-accounts.ts)                        | signing out deletes that account's data, and switching deletes nothing                                         |
| **[Assistant](src/assistant)**           | [Set up agents](src/assistant/set-up-agents.ts)                        | two Claude accounts on one Computer: signed out, added, used first, removed, uninstalled                       |
|                                          | [First chat](src/assistant/first-chat.ts)                              | asked on a laptop, gone on with on a phone, reloaded, stopped, answered, restarted halfway, removed and undone |
|                                          | [Primary Computer](src/assistant/primary-computer.ts)                  | chats stay on their Computer, the Assistant opens on the primary one, and works on when it is away             |
|                                          | [Choose the Apps](src/assistant/choose-apps.ts)                        | an App is switched off for a chat, asked for, allowed; a delete waits for a yes, through a reload and a crash  |
|                                          | [Several Computers](src/assistant/several-computers.ts)                | a chat uses Todos on two Computers, says which, and says when one is away                                      |
|                                          | [Cards](src/assistant/cards.ts)                                        | a card opens its thing, Back is the chat, and one that is gone or away says so                                 |
|                                          | [Schedules](src/assistant/schedules.ts)                                | something is scheduled, done by itself, changed, paused and removed, and goes on without its chat              |
|                                          | [Missed](src/assistant/missed.ts)                                      | done once when the Computer is back, and never twice after a crash                                             |
|                                          | [Memory](src/assistant/memory.ts)                                      | what it is told to remember is known in every chat there, edited, until forgotten                              |
|                                          | [Away and back](src/assistant/away-and-back.ts)                        | the network, Cloud, the Computer or Connect goes away while it works, and nothing is lost                      |
| **[Real agents](src/real-agents)**       | [Claude](src/real-agents/claude.ts), [Codex](src/real-agents/codex.ts) | the real one adds a todo, shows it as a card, reads the internet, and asks before it deletes it                |
| **[Apps from a folder](src/local-apps)** | [Build your own](src/local-apps/build-your-own.ts)                     | an App in a folder is built, reloaded, broken and mended, keeps its data, and an AI uses it                    |
| **[When things go wrong](src/failures)** | [Scenes](src/failures/scenes.ts)                                       | every Scene of the fake world                                                                                  |

They do not cover:

- **A todo written with no connection.** Todos can't be written then yet. One
  written just before the page closes can be lost when the Computer had not saved it.
- **An update of Connect or an App**, which needs an older release to start from.
  CI's `upgrade` job plays that.
- **The phone app.** The phone here is a browser of a phone's size.
- The real Google, the tunnel that reaches a Computer from outside, or the real
  bucket: they run on one Mac, with the fake Google.

## Usage

### Play them

In DevTools: **Workbench**, this worktree, **Tests** under `connect`. Or, with
DevTools running:

```sh
pnpm -F @kestack/connect-scenarios play connect          # every one
pnpm -F @kestack/connect-scenarios play connect/live     # one section
pnpm -F @kestack/connect-scenarios play add-an-app       # one, by its name
```

- An agent plays them with `workbench_scenario_play`.
- One that fails leaves its browsers and its Computers open to look at, until it
  plays again.
- What you have not committed is played too.
- The pictures and the log are in `.workbench/scenarios/<name>/`.

### Pretend agents

Scenarios of the Assistant use nobody's real account, but for **Real agents**. They run
`connect/launcher-with-pretend-agents`: the same Launcher with a home folder of its own,
and in it a [program named `claude`](src/pretend-agents/claude.ts) that speaks to
Connect as the real one does. A Scenario signs it in with `signInToClaude`, or as a
person would, with `setUpClaude`. It says back what it hears, but for a
[few prompts](src/pretend-agents/replies.ts):

| Prompt                  | What it does                              |
| ----------------------- | ----------------------------------------- |
| `Count to 500`          | counts slowly, to stop or cut off halfway |
| `Ask me for a color`    | asks a question, and says what was chosen |
| `What did I say first?` | says the first prompt of the chat         |

### Real agents

`connect/real-agents` uses the Claude and the Codex signed in on this Mac, and counts
towards their plans. With a home folder of its own beside the usual one, such as
`~/.claude-something`, that account is used. Play it after a change to how Connect talks to
agents, or to what it tells them.

### Write one

A file in its section's folder whose default export is a `scenario`, named in
[src/index.ts](src/index.ts). What it can do is in
[@kestack/workbench](../../../devtools/workbench/README.md#write-a-scenario).

- What two of them do goes in `src/shared/`.
- A step is one thing a person does and what they then see. Its name is what
  the picture shows.
- It also checks what the screen cannot show: files on the Computer, what was
  downloaded, how often something started.
- It signs in as a `newPerson`, since others play at the same time.
- What a page shows may be its own kept copy. To prove something is on the
  Computer, open a second browser.
- Name its browsers by what they stand for, such as `Laptop` and `Phone`. The
  pictures say it.
- What is live must show within a second: `seeAtOnce`.
- `run.browser` stands in for a real one, with a debugger attached. With that, Chrome
  now and then holds back a waiting Service Worker until the page loads again,
  which it does not do otherwise. So `new-version` reloads until it is there.
- `connect/ui-to-update` is a second copy of the Cloud UI that only `new-version`
  uses: it puts versions online there, and the one you use stays as it is.
- Before it counts, break the code on purpose and see it fail.
