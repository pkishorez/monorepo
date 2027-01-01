# The accounts on a Computer

An account is what the Assistant works with on a Computer: a Claude, ChatGPT, Grok or other plan
the User signed in to, or a key. Screens say **account**, and the code says agent.

| Account         | Runs on                                      |
| --------------- | -------------------------------------------- |
| Claude          | the Computer's own Claude Code               |
| everything else | OpenCode, which is inside the Connect server |

Both come from AI toolkit's [`accounts`](../../../foundation/toolkits/ai-toolkit/src/accounts/README.md),
which decides where each keeps its files. Connect never looks inside.

## Where they come from

- **Claude is always there** until it is removed, also when Claude Code is not installed, so its page
  can install it. It is the account that `claude` in a terminal uses.
- **Add an account** offers the ones most people have, and behind them every provider OpenCode
  knows. Most of those take a key.
- **A second account of the same provider** is one more row, such as “ChatGPT 2”. The User may
  rename any.

## What Connect keeps

One table in `connect.sqlite`, in the Connect server's folder: each account's provider, its name and
its folder. One that was removed keeps its row, as its chats can still be read. Adding an account of
that provider again brings it back, and its chats go on.

Who is signed in is never kept. Connect asks when it starts, when an account is added, each
time its page opens, and on **Check again**. What is left of its usage comes with the same answer.

**Removing an account signs it out on that Computer**, but for the Claude that the terminal uses:
that one only leaves Connect.

## Only what Connect gives it

A chat hears our instructions and has our tools, and its agent can use the files and the terminal
of the Computer. It sees nothing of the User's own setup for Claude Code or OpenCode: no settings,
rules, skills, plugins or MCP servers. So a chat does the same on every Computer and account.

## Claude Code

| On the Computer                          | The page shows                                       |
| ---------------------------------------- | ---------------------------------------------------- |
| not there                                | **Install**, which runs Claude's own installer       |
| too old, and it can update itself        | **Update**, which runs `claude update`               |
| too old, and something else installed it | that it must be updated on the Computer, and no more |
| new enough                               | nothing                                              |

- **Connect never adds a second copy**, and never replaces one it can't update.
- **One that can update itself is kept up to date**, once a day, without a word, unless the User
  turned that off with `DISABLE_UPDATES` or `DISABLE_AUTOUPDATER`.
- It is run with the User's own `PATH`, from their login shell, as Connect itself is started
  in the background without it.

## Signing in from Connect

It works from any device: the sign-in runs on the Computer, and the screen shows its link.

- **Some pages give a code to bring back**, as Claude's does. Others take one that the screen shows,
  and go on by themselves, as ChatGPT's does.
- **A link, a code or a key is never logged, nor kept by Connect.** It goes to the one that signs in
  over the Computer's own connection, and is gone from Connect when the sign-in ends.
- One that is left alone ends by itself, and so does one that is cancelled.

## Codex and Antigravity

Connect once ran those two itself. Their accounts, chats and schedules are deleted when this
Connect first starts. `~/.codex` and `~/.gemini` are never touched. A ChatGPT plan is now signed in
to as an account of its own.
