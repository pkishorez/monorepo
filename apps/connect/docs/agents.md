# The agents on a Computer

An agent is Claude or Codex on one Computer, with one home folder: the folder the
program keeps its sign-in, its settings and its past in. Claude reads it from
`CLAUDE_CONFIG_DIR` and Codex from `CODEX_HOME`. Two accounts are two folders,
and so two agents.

## Where they come from

- **`~/.claude` and `~/.codex` are always there**, even when the program is not
  installed, so the page can say how to install it. They can be removed, and added
  again by their folder.
- **Any other is added by its folder.** Connect knows one by the files the program
  leaves in it, and refuses a folder neither ever used. It never makes one: the User
  signs in with a new folder in a terminal first. Codex wants that folder made
  before, so its command does.
- **A folder is one agent**, never two, also when it is reached by a link.

## What Connect keeps

One table in `connect.sqlite`, in the Connect server's folder: each agent's kind,
name, folder, model, thinking, and when it was last put first. The one put first
last is used first. An agent that was removed keeps its row, so **Undo** and adding the
folder again bring back what the User chose.

Which account is signed in is never kept. Connect asks the program when it starts,
when an agent is added or its folder changes, and on **Check again**.

## How Connect runs one

- **With the User's own `PATH`**, from their login shell, as Connect itself is started
  in the background without it.
- **`CLAUDE_CONFIG_DIR` is left out for `~/.claude`.** Set to that same folder,
  Claude looks for its sign-in in another place, and is signed out. `CODEX_HOME` is
  left out for `~/.codex`: set to a folder that is not there, Codex does not start.
- Connect never reads or writes a sign-in, and never signs in to anything.
