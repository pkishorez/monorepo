# The agents on a Computer

An agent is Claude, Codex or Antigravity on one Computer, with one home folder: the folder the
program keeps its sign-in, its settings and its past in. Claude reads it from
`CLAUDE_CONFIG_DIR` and Codex from `CODEX_HOME`. Two accounts are two folders,
and so two agents. Antigravity keeps its sign-in in one place for the whole
Computer, so there is one of it.

## Where they come from

- **`~/.claude` and `~/.codex` are always there**, even when the program is not
  installed, so the page can say how to install it. They can be removed, and added
  again by their folder.
- **Another account gets a new folder**, which Connect makes, and the User signs in to it
  from Connect.
- **One already used is added by its folder.** Connect knows one by the files the program
  leaves in it, and refuses a folder none of them ever used.
- **A folder is one agent**, never two, also when it is reached by a link.

## What Connect keeps

One table in `connect.sqlite`, in the Connect server's folder: each agent's kind,
name, folder, model, thinking, and when it was last put first. The one put first
last is used first. An agent that was removed keeps its row, so **Undo** and adding the
folder again bring back what the User chose.

Which account is signed in is never kept. Connect asks the program when it starts,
when an agent is added or its folder changes, each time its page opens, and on
**Check again**. What is left of its usage comes with the same answer.

## How Connect runs one

- **With the User's own `PATH`**, from their login shell, as Connect itself is started
  in the background without it.
- **`CLAUDE_CONFIG_DIR` is left out for `~/.claude`.** Set to that same folder,
  Claude looks for its sign-in in another place, and is signed out. `CODEX_HOME` is
  left out for `~/.codex`: set to a folder that is not there, Codex does not start.
- Connect never reads or writes a sign-in.

## Signing in from Connect

The program itself signs in: Connect starts its own sign-in on the Computer, passes on the
link it gives, and passes back the code the User brings.

- **Claude and Antigravity give a code to bring back.** Codex shows one to type on its page,
  and goes on by itself.
- **A link or a code is never logged or stored.** It goes between the program and the
  screen, over the Computer's own connection, and is gone when the sign-in ends.
- One that is left alone ends by itself, and so does one that is cancelled.
